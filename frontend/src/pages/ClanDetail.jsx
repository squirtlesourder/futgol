import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { clanApi } from '../api';
import { useApi, useDocumentTitle } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fromInputDateTime, formatDate, formatDateTime, positionLabel, relativeDate } from '../utils/format';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  LinkButton,
  LoadingState,
  Modal,
  PageHeader,
  SectionHeader,
  Select,
  StatTile,
  Tabs,
  Textarea,
} from '../components/ui';
import { ChallengeList, PostFeed } from '../components/domain';

const ROLE_LABEL = { leader: 'Líder', officer: 'Oficial', member: 'Miembro' };
const ROLE_TONE = { leader: 'amber', officer: 'violet', member: 'neutral' };

export function ClanDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => clanApi.get(id), [id]);
  const [tab, setTab] = useState('wall');
  const [joinBusy, setJoinBusy] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [posting, setPosting] = useState(false);
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [challengeForm, setChallengeForm] = useState({ opponent_clan_id: '', proposed_date: '', location: '', message: '' });
  const [challengeError, setChallengeError] = useState(null);
  const [challengeSaving, setChallengeSaving] = useState(false);
  const [respondingId, setRespondingId] = useState(null);
  const [memberBusy, setMemberBusy] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ description: '', color: '#1FD18A', is_open: 1 });
  const [settingsError, setSettingsError] = useState(null);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const clan = data?.clan;
  const members = data?.members || [];
  const posts = data?.posts || [];
  const challenges = data?.challenges || [];
  const permissions = data?.permissions || {};
  const membership = data?.my_membership;

  const opponentsApi = useApi(
    () => (challengeOpen ? clanApi.list() : Promise.resolve({ items: [] })),
    [challengeOpen],
  );

  useDocumentTitle(clan?.name || 'Clan');

  const activeMembers = members.filter((member) => member.status === 'active');
  const pendingMembers = members.filter((member) => member.status === 'pending');
  const opponents = (opponentsApi.data?.items || []).filter((item) => Number(item.id) !== Number(clan?.id));
  const myRole = membership?.role;

  const myChallengesPending = useMemo(
    () => challenges.filter((challenge) => challenge.status === 'pending').length,
    [challenges],
  );

  if (loading) return <LoadingState label="Cargando clan…" />;
  if (error) return <ErrorState error={error} onRetry={reload} title="No pudimos cargar el clan" />;
  if (!clan) {
    return (
      <EmptyState
        icon="shield"
        title="Clan no encontrado"
        action={<LinkButton to="/app/clans" variant="secondary">Volver a clanes</LinkButton>}
      />
    );
  }

  const join = async () => {
    setJoinBusy(true);
    try {
      const result = await clanApi.join(clan.id);
      toast.success(result.message);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setJoinBusy(false);
    }
  };

  const leave = async () => {
    setLeaveBusy(true);
    try {
      const result = await clanApi.leave(clan.id);
      toast.success(result.message);
      setLeaveOpen(false);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLeaveBusy(false);
    }
  };

  const publish = async (content) => {
    setPosting(true);
    try {
      await clanApi.createPost(clan.id, content);
      toast.success('Publicación creada.');
      await reload();
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    } finally {
      setPosting(false);
    }
  };

  const deletePost = async (postId) => {
    try {
      await clanApi.deletePost(clan.id, postId);
      toast.success('Publicación eliminada.');
      await reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const respondMember = async (memberId, accept) => {
    setMemberBusy(`${memberId}-${accept ? 'a' : 'r'}`);
    try {
      const result = await clanApi.respondMember(clan.id, memberId, accept);
      toast.success(result.message);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMemberBusy(null);
    }
  };

  const changeRole = async (memberId, role) => {
    setMemberBusy(`${memberId}-role`);
    try {
      const result = await clanApi.updateMemberRole(clan.id, memberId, role);
      toast.success(result.message);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMemberBusy(null);
    }
  };

  const confirmRemove = async () => {
    setRemoveBusy(true);
    try {
      const result = await clanApi.removeMember(clan.id, removeTarget.id);
      toast.success(result.message);
      setRemoveTarget(null);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRemoveBusy(false);
    }
  };

  const respondChallenge = async (challengeId, accept) => {
    setRespondingId(challengeId);
    try {
      const result = await clanApi.respondChallenge(challengeId, accept);
      toast.success(result.message);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRespondingId(null);
    }
  };

  const openChallenge = () => {
    setChallengeForm({ opponent_clan_id: '', proposed_date: '', location: '', message: '' });
    setChallengeError(null);
    setChallengeOpen(true);
  };

  const openSettings = () => {
    setSettingsForm({
      description: clan.description || '',
      color: clan.color || '#1FD18A',
      is_open: Number(clan.is_open) ? 1 : 0,
    });
    setSettingsError(null);
    setSettingsOpen(true);
  };

  const submitSettings = async (event) => {
    event.preventDefault();
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      const result = await clanApi.update(clan.id, {
        description: settingsForm.description.trim() || null,
        color: settingsForm.color,
        is_open: Number(settingsForm.is_open),
      });
      toast.success(result.message || 'Clan actualizado.');
      setSettingsOpen(false);
      await reload();
    } catch (err) {
      setSettingsError(err);
    } finally {
      setSettingsSaving(false);
    }
  };

  const submitChallenge = async (event) => {
    event.preventDefault();
    if (!challengeForm.opponent_clan_id) {
      setChallengeError({ message: 'Selecciona el clan rival.', fields: {} });
      return;
    }
    if (!challengeForm.proposed_date || new Date(challengeForm.proposed_date) <= new Date()) {
      setChallengeError({ message: 'La fecha debe estar en el futuro.', fields: { proposed_date: 'Selecciona una fecha futura.' } });
      return;
    }
    if (challengeForm.location.trim().length < 3) {
      setChallengeError({ message: 'Indica el lugar del desafío.', fields: { location: 'Mínimo 3 caracteres.' } });
      return;
    }
    setChallengeSaving(true);
    setChallengeError(null);
    try {
      const result = await clanApi.createChallenge({
        challenger_clan_id: Number(clan.id),
        opponent_clan_id: Number(challengeForm.opponent_clan_id),
        proposed_date: fromInputDateTime(challengeForm.proposed_date),
        location: challengeForm.location.trim(),
        message: challengeForm.message.trim() || null,
      });
      toast.success(result.message);
      setChallengeOpen(false);
      setTab('challenges');
      await reload();
    } catch (err) {
      setChallengeError(err);
    } finally {
      setChallengeSaving(false);
    }
  };

  const tabs = [
    { id: 'wall', label: 'Muro', icon: 'send', count: posts.length },
    { id: 'members', label: 'Miembros', icon: 'users', count: activeMembers.length },
    { id: 'challenges', label: 'Desafíos', icon: 'swap', count: challenges.length },
  ];

  return (
    <div className="page clan-detail">
      <PageHeader
        eyebrow={(
          <span className="page-header__eyebrow-inline">
            <Badge tone="lime">{clan.tag}</Badge>
            <Badge tone={clan.is_open ? 'lime' : 'amber'} dot>{clan.is_open ? 'Ingreso abierto' : 'Con solicitud'}</Badge>
          </span>
        )}
        title={clan.name}
        subtitle={(
          <>
            <Icon name="users" size={15} /> {activeMembers.length} miembros activos
            {' · '}Liderado por {clan.creator_name}
            {' · '}Creado {formatDate(clan.created_at)}
          </>
        )}
        actions={(
          <div className="page-header__actions-row">
            <LinkButton to="/app/clans" variant="ghost" icon="arrowLeft">Volver</LinkButton>
            {!membership ? (
              <Button variant="primary" icon="plus" loading={joinBusy} onClick={join}>
                {clan.is_open ? 'Unirme al clan' : 'Solicitar ingreso'}
              </Button>
            ) : null}
            {membership?.status === 'pending' ? <Badge tone="amber">Solicitud pendiente de aprobación</Badge> : null}
            {membership?.status === 'active' && myRole !== 'leader' ? (
              <Button variant="ghost" icon="logout" onClick={() => setLeaveOpen(true)}>Salir del clan</Button>
            ) : null}
            {permissions.can_challenge ? (
              <Button variant="secondary" icon="swap" onClick={openChallenge}>Desafiar a un clan</Button>
            ) : null}
            {permissions.is_leader ? (
              <Button variant="ghost" icon="settings" onClick={openSettings}>Editar clan</Button>
            ) : null}
          </div>
        )}
      />

      {membership?.status === 'pending' ? (
        <Alert tone="warning" title="Tu solicitud está en revisión">
          El líder o un oficial del clan debe aprobarla. Mientras tanto puedes revisar el muro y los desafíos.
        </Alert>
      ) : null}

      {permissions.is_leader ? (
        <Alert tone="info" title="Eres el líder de este clan">
          Puedes aprobar solicitudes, nombrar oficiales, eliminar miembros y enviar desafíos. El liderazgo no puede abandonarse sin transferirlo.
        </Alert>
      ) : null}

      <Card className="clan-hero" style={{ '--clan-color': clan.color || '#1FD18A' }}>
        <div className="clan-hero__badge">{clan.tag}</div>
        <div className="clan-hero__copy">
          <p>
            {clan.description || 'Este clan todavía no escribió una presentación. El muro y los desafíos son el mejor lugar para empezar.'}
          </p>
          <div className="clan-hero__meta">
            <span><Icon name="shield" size={14} /> {activeMembers.length} de {activeMembers.length + pendingMembers.length} miembros</span>
            <span><Icon name="swap" size={14} /> {challenges.filter((item) => item.status === 'accepted').length} desafíos aceptados</span>
            {(clan.avg_rating || 0) > 0 ? <span><Icon name="star" size={14} /> Nivel promedio {Number(clan.avg_rating).toFixed(2)}</span> : null}
            {myRole && membership?.status === 'active' ? <span><Icon name="user" size={14} /> Tu rol: {ROLE_LABEL[myRole] || myRole}</span> : null}
          </div>
        </div>
      </Card>

      <section className="mini-stats">
        <StatTile icon="users" label="Miembros activos" value={activeMembers.length} hint={pendingMembers.length ? `${pendingMembers.length} solicitudes pendientes` : 'Sin solicitudes pendientes'} />
        <StatTile icon="send" label="Publicaciones" value={posts.length} hint="Últimas 40 del muro" tone="blue" />
        <StatTile icon="swap" label="Desafíos" value={challenges.length} hint={`${myChallengesPending} pendientes de respuesta`} tone="violet" />
        <StatTile icon="star" label="Nivel promedio" value={activeMembers.length ? (activeMembers.reduce((sum, member) => sum + Number(member.avg_rating || 0), 0) / activeMembers.length).toFixed(2) : '—'} hint="Rating de los miembros" tone="amber" />
      </section>

      <Tabs tabs={tabs} active={tab} onChange={setTab} className="clan-detail__tabs" />

      {tab === 'wall' ? (
        <div className="detail-grid">
          <Card className="detail-grid__main">
            <SectionHeader
              eyebrow="Vestuario"
              title="Muro del clan"
              subtitle={permissions.can_post ? 'Comparte convocatorias, resultados y mensajes internos.' : 'Solo los miembros activos pueden publicar.'}
            />
            <PostFeed
              clanId={clan.id}
              posts={posts}
              permissions={permissions}
              onPublish={publish}
              onDelete={deletePost}
              publishing={posting}
            />
          </Card>

          <div className="detail-grid__side">
            <Card>
              <SectionHeader eyebrow="Ficha" title="Información" />
              <dl className="fact-list">
                <div><dt>Tag</dt><dd>{clan.tag}</dd></div>
                <div><dt>Ingreso</dt><dd>{clan.is_open ? 'Abierto' : 'Con solicitud'}</dd></div>
                <div><dt>Líder</dt><dd>{clan.creator_name}</dd></div>
                <div><dt>Creado</dt><dd>{formatDateTime(clan.created_at)}</dd></div>
                <div><dt>Miembros</dt><dd>{activeMembers.length}</dd></div>
                <div><dt>Desafíos aceptados</dt><dd>{challenges.filter((item) => item.status === 'accepted').length}</dd></div>
              </dl>
            </Card>

            <Card>
              <SectionHeader eyebrow="Plantilla" title="Cuerpo técnico" />
              <ul className="clan-staff">
                {activeMembers.slice(0, 5).map((member) => (
                  <li key={member.id}>
                    <Avatar name={member.name} color={member.avatar_color} size="xs" />
                    <span>
                      <Link to={`/app/players/${member.user_id}`}>{member.name}</Link>
                      <small>{positionLabel(member.position)}</small>
                    </span>
                    <Badge tone={ROLE_TONE[member.role] || 'neutral'}>{ROLE_LABEL[member.role] || member.role}</Badge>
                  </li>
                ))}
              </ul>
              <button type="button" className="inline-link" onClick={() => setTab('members')}>Ver plantilla completa <Icon name="arrowRight" size={14} /></button>
            </Card>

            {permissions.can_challenge ? (
              <Card className="profile-side-cta">
                <Icon name="swap" size={22} />
                <h3>¿Listos para competir?</h3>
                <p>Envía un desafío formal. Si el rival acepta, Futgool crea el partido automáticamente.</p>
                <Button variant="secondary" size="sm" icon="swap" onClick={openChallenge}>Crear desafío</Button>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === 'members' ? (
        <div className="stack">
          {pendingMembers.length > 0 ? (
            <Card>
              <SectionHeader
                eyebrow="Solicitudes"
                title={`${pendingMembers.length} jugador${pendingMembers.length === 1 ? '' : 'es'} esperando`}
                subtitle="Aprueba o rechaza el ingreso al clan."
              />
              <ul className="member-list member-list--pending">
                {pendingMembers.map((member) => (
                  <li className="member-row" key={member.id}>
                    <Avatar name={member.name} color={member.avatar_color} size="sm" />
                    <div className="member-row__main">
                      <strong>{member.name}</strong>
                      <small>{positionLabel(member.position)} · {member.matches_played} partidos · Rating {Number(member.avg_rating || 0).toFixed(2)}</small>
                    </div>
                    <Badge tone="amber">Pendiente</Badge>
                    <div className="member-row__actions">
                      <Button size="xs" variant="lime" icon="check" loading={memberBusy === `${member.id}-a`} onClick={() => respondMember(member.id, true)}>Aprobar</Button>
                      <Button size="xs" variant="ghost" icon="close" loading={memberBusy === `${member.id}-r`} onClick={() => respondMember(member.id, false)}>Rechazar</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card>
            <SectionHeader
              eyebrow="Plantilla"
              title="Miembros activos"
              subtitle={`${activeMembers.length} jugadores. El líder puede nombrar oficiales y quitar miembros.`}
              action={permissions.can_challenge ? <Button size="sm" variant="secondary" icon="swap" onClick={openChallenge}>Desafiar</Button> : null}
            />
            <ul className="member-list">
              {activeMembers.map((member) => (
                <li className="member-row" key={member.id}>
                  <Avatar name={member.name} color={member.avatar_color} size="sm" />
                  <div className="member-row__main">
                    <strong>
                      <Link to={`/app/players/${member.user_id}`}>{member.name}</Link>
                      {Number(member.user_id) === Number(user?.id) ? <Badge tone="lime">Tú</Badge> : null}
                    </strong>
                    <small>{positionLabel(member.position)} · {member.matches_played} partidos · Rating {Number(member.avg_rating || 0).toFixed(2)}</small>
                    <small>Se unió {member.joined_at ? relativeDate(member.joined_at) : 'recientemente'}</small>
                  </div>
                  <Badge tone={ROLE_TONE[member.role] || 'neutral'}>{ROLE_LABEL[member.role] || member.role}</Badge>
                  {permissions.is_leader && member.role !== 'leader' ? (
                    <div className="member-row__actions">
                      <Select
                        className="select--inline"
                        value={member.role}
                        onChange={(event) => changeRole(member.id, event.target.value)}
                        disabled={memberBusy === `${member.id}-role`}
                        aria-label={`Rol de ${member.name}`}
                      >
                        <option value="member">Miembro</option>
                        <option value="officer">Oficial</option>
                      </Select>
                      <Button size="xs" variant="danger" icon="trash" onClick={() => setRemoveTarget(member)}>Quitar</Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      ) : null}

      {tab === 'challenges' ? (
        <Card>
          <SectionHeader
            eyebrow="Competencia"
            title="Desafíos entre clanes"
            subtitle="Al aceptar un desafío se crea un partido con la fecha y cancha propuestas."
            action={permissions.can_challenge ? <Button size="sm" variant="primary" icon="swap" onClick={openChallenge}>Nuevo desafío</Button> : null}
          />
          <ChallengeList
            challenges={challenges}
            clanId={clan.id}
            permissions={permissions}
            onRespond={respondChallenge}
            respondingId={respondingId}
          />
        </Card>
      ) : null}

      <ConfirmDialog
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onConfirm={leave}
        title="¿Salir del clan?"
        text="Dejarás de ver el muro privado y no podrás participar en desafíos con este clan. Puedes volver a solicitar ingreso más adelante."
        confirmLabel="Salir del clan"
        loading={leaveBusy}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
        title="¿Quitar miembro del clan?"
        text={removeTarget ? `${removeTarget.name} dejará de pertenecer al clan y perderá acceso al muro privado.` : ''}
        confirmLabel="Quitar miembro"
        loading={removeBusy}
      />

      <Modal
        open={challengeOpen}
        onClose={() => setChallengeOpen(false)}
        title="Desafiar a un clan"
        subtitle="Propón fecha, cancha y un mensaje. El clan rival debe aceptar."
        footer={(
          <>
            <Button variant="ghost" onClick={() => setChallengeOpen(false)}>Cancelar</Button>
            <Button variant="primary" icon="swap" loading={challengeSaving} onClick={submitChallenge}>Enviar desafío</Button>
          </>
        )}
      >
        {challengeError ? <Alert tone="danger" title="No pudimos enviar el desafío">{challengeError.message}</Alert> : null}
        <form className="stack-form" onSubmit={submitChallenge}>
          <Select
            label="Clan rival"
            value={challengeForm.opponent_clan_id}
            error={challengeError?.fields?.opponent_clan_id}
            onChange={(event) => setChallengeForm({ ...challengeForm, opponent_clan_id: event.target.value })}
            required
          >
            <option value="">Selecciona un clan</option>
            {opponents.map((opponent) => (
              <option key={opponent.id} value={opponent.id}>{opponent.name} [{opponent.tag}] · {opponent.member_count} miembros</option>
            ))}
          </Select>
          {opponentsApi.loading ? <LoadingState compact label="Cargando clanes…" /> : null}
          <div className="form-grid">
            <Input
              label="Fecha y hora"
              type="datetime-local"
              value={challengeForm.proposed_date}
              error={challengeError?.fields?.proposed_date}
              onChange={(event) => setChallengeForm({ ...challengeForm, proposed_date: event.target.value })}
              required
            />
            <Input
              label="Cancha o sede"
              icon="pin"
              maxLength={150}
              value={challengeForm.location}
              error={challengeError?.fields?.location}
              onChange={(event) => setChallengeForm({ ...challengeForm, location: event.target.value })}
              required
            />
          </div>
          <Textarea
            label="Mensaje para el rival"
            rows={3}
            maxLength={500}
            placeholder="Ej: Llevamos 2 semanas preparando la revancha. ¿Se animan?"
            value={challengeForm.message}
            error={challengeError?.fields?.message}
            onChange={(event) => setChallengeForm({ ...challengeForm, message: event.target.value })}
          />
          {opponents.length === 0 && !opponentsApi.loading ? (
            <Alert tone="info">No hay otros clanes disponibles para desafiar en este momento.</Alert>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Editar clan"
        subtitle="Actualiza la presentación y el tipo de ingreso. El nombre y el tag se mantienen estables."
        footer={(
          <>
            <Button variant="ghost" onClick={() => setSettingsOpen(false)}>Cancelar</Button>
            <Button variant="primary" icon="check" loading={settingsSaving} onClick={submitSettings}>Guardar cambios</Button>
          </>
        )}
      >
        {settingsError ? <Alert tone="danger" title="No pudimos actualizar el clan">{settingsError.message}</Alert> : null}
        <form className="stack-form" onSubmit={submitSettings}>
          <div className="form-grid">
            <Input
              label="Color del clan"
              type="color"
              value={settingsForm.color}
              onChange={(event) => setSettingsForm({ ...settingsForm, color: event.target.value })}
            />
            <Select
              label="Tipo de ingreso"
              value={settingsForm.is_open}
              onChange={(event) => setSettingsForm({ ...settingsForm, is_open: event.target.value })}
            >
              <option value={1}>Abierto · se une al instante</option>
              <option value={0}>Con solicitud · el líder aprueba</option>
            </Select>
          </div>
          <Textarea
            label="Descripción"
            rows={4}
            maxLength={500}
            placeholder="Identidad, barrio, nivel de juego, horarios habituales…"
            value={settingsForm.description}
            onChange={(event) => setSettingsForm({ ...settingsForm, description: event.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
}
