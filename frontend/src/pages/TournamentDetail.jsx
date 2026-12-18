import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { playerApi, tournamentApi } from '../api';
import { useApi, useDocumentTitle } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fieldError } from '../utils/ui';
import { formatDate, formatDateTime, positionLabel, statusLabel, statusTone } from '../utils/format';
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
  ProgressBar,
  SectionHeader,
  Select,
  StatTile,
  Tabs,
  Textarea,
} from '../components/ui';
import { BracketView, FixtureList, StandingsTable } from '../components/domain';

const EMPTY_EDIT = {
  name: '',
  description: '',
  format: 'league',
  max_teams: 8,
  team_size: 7,
  start_date: '',
  end_date: '',
  location: '',
  rules: '',
  points_win: 3,
  points_draw: 1,
};

const toDateInput = (value) => (value ? String(value).slice(0, 10) : '');

export function TournamentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => tournamentApi.get(id), [id]);
  const [tab, setTab] = useState('summary');
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState(EMPTY_EDIT);
  const [editError, setEditError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [teamForm, setTeamForm] = useState({ name: '', color: '#1FD18A', captain_id: '', member_ids: [] });
  const [teamError, setTeamError] = useState(null);
  const [teamSaving, setTeamSaving] = useState(false);
  const [memberTeam, setMemberTeam] = useState(null);
  const [memberForm, setMemberForm] = useState([]);
  const [memberSaving, setMemberSaving] = useState(false);
  const [deleteTeam, setDeleteTeam] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generateBusy, setGenerateBusy] = useState(false);
  const [removeMember, setRemoveMember] = useState(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  const playersApi = useApi(
    () => (teamOpen || memberTeam ? playerApi.list({ per_page: 60 }) : Promise.resolve({ items: [] })),
    [teamOpen, memberTeam],
  );

  const tournament = data?.tournament;
  const teams = data?.teams || [];
  const fixtures = data?.fixtures || [];
  const standings = data?.standings || [];
  const bracket = data?.bracket || {};
  const permissions = data?.permissions || {};
  const playerItems = playersApi.data?.items || [];

  useDocumentTitle(tournament?.name || 'Torneo');

  useEffect(() => {
    if (!tournament) return;
    setEditForm({
      name: tournament.name || '',
      description: tournament.description || '',
      format: tournament.format || 'league',
      max_teams: tournament.max_teams || 8,
      team_size: tournament.team_size || 7,
      start_date: toDateInput(tournament.start_date),
      end_date: toDateInput(tournament.end_date),
      location: tournament.location || '',
      rules: tournament.rules || '',
      points_win: tournament.points_win ?? 3,
      points_draw: tournament.points_draw ?? 1,
    });
  }, [tournament]);

  const registeredIds = useMemo(
    () => new Set(teams.flatMap((team) => (team.members || []).map((member) => Number(member.id)))),
    [teams],
  );

  const availablePlayers = playerItems.filter((player) => !registeredIds.has(Number(player.id)));

  if (loading) return <LoadingState label="Cargando torneo…" />;
  if (error) return <ErrorState error={error} onRetry={reload} title="No pudimos cargar el torneo" />;
  if (!tournament) {
    return (
      <EmptyState
        icon="trophy"
        title="Torneo no encontrado"
        action={<LinkButton to="/app/tournaments" variant="secondary">Volver a torneos</LinkButton>}
      />
    );
  }

  const editable = permissions.can_manage && ['draft', 'open'].includes(tournament.status);
  const champion = tournament.champion_name;

  const updateEdit = (patch) => setEditForm((current) => ({ ...current, ...patch }));

  const openEdit = () => {
    setEditError(null);
    setEditOpen(true);
  };

  const submitEdit = async (event) => {
    event.preventDefault();
    const fields = {};
    if (editForm.name.trim().length < 4) fields.name = 'Mínimo 4 caracteres.';
    if (Number(editForm.max_teams) < 2) fields.max_teams = 'Se necesitan al menos 2 equipos.';
    if (Number(editForm.team_size) < 1) fields.team_size = 'Indica jugadores por equipo.';
    if (editForm.start_date && editForm.end_date && editForm.end_date < editForm.start_date) fields.end_date = 'Debe ser posterior al inicio.';
    if (Object.keys(fields).length) {
      setEditError({ message: 'Revisa los campos marcados.', fields });
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      await tournamentApi.update(tournament.id, {
        name: editForm.name.trim(),
        description: editForm.description.trim() || null,
        format: editForm.format,
        max_teams: Number(editForm.max_teams),
        team_size: Number(editForm.team_size),
        start_date: editForm.start_date || null,
        end_date: editForm.end_date || null,
        location: editForm.location.trim() || null,
        rules: editForm.rules.trim() || null,
        points_win: Number(editForm.points_win),
        points_draw: Number(editForm.points_draw),
      });
      toast.success('Torneo actualizado.');
      setEditOpen(false);
      await reload();
    } catch (err) {
      setEditError(err);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (nextStatus, message) => {
    setSaving(true);
    try {
      await tournamentApi.update(tournament.id, {
        name: tournament.name,
        format: tournament.format,
        max_teams: Number(tournament.max_teams),
        team_size: Number(tournament.team_size),
        description: tournament.description || null,
        start_date: toDateInput(tournament.start_date) || null,
        end_date: toDateInput(tournament.end_date) || null,
        location: tournament.location || null,
        rules: tournament.rules || null,
        points_win: Number(tournament.points_win ?? 3),
        points_draw: Number(tournament.points_draw ?? 1),
        status: nextStatus,
      });
      toast.success(message);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openTeam = () => {
    setTeamForm({ name: '', color: '#1FD18A', captain_id: String(user?.id || ''), member_ids: [] });
    setTeamError(null);
    setTeamOpen(true);
  };

  const submitTeam = async (event) => {
    event.preventDefault();
    if (teamForm.name.trim().length < 2) {
      setTeamError({ message: 'Indica un nombre de equipo.', fields: { name: 'Mínimo 2 caracteres.' } });
      return;
    }
    const captain = Number(teamForm.captain_id) || Number(user?.id);
    const memberIds = Array.from(new Set([captain, ...teamForm.member_ids.map(Number)])).filter(Boolean);
    setTeamSaving(true);
    setTeamError(null);
    try {
      await tournamentApi.addTeam(tournament.id, {
        name: teamForm.name.trim(),
        color: teamForm.color,
        captain_id: captain,
        member_ids: memberIds,
      });
      toast.success('Equipo inscrito en el torneo.');
      setTeamOpen(false);
      setTab('teams');
      await reload();
    } catch (err) {
      setTeamError(err);
    } finally {
      setTeamSaving(false);
    }
  };

  const openMembers = (team) => {
    setMemberTeam(team);
    setMemberForm([]);
  };

  const submitMembers = async (event) => {
    event.preventDefault();
    if (!memberForm.length) {
      toast.warning('Selecciona al menos un jugador.');
      return;
    }
    setMemberSaving(true);
    try {
      await tournamentApi.addMembers(tournament.id, memberTeam.id, memberForm.map(Number));
      toast.success('Jugadores agregados al equipo.');
      setMemberTeam(null);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMemberSaving(false);
    }
  };

  const confirmDeleteTeam = async () => {
    setDeleteBusy(true);
    try {
      await tournamentApi.deleteTeam(tournament.id, deleteTeam.id);
      toast.success('Equipo eliminado del torneo.');
      setDeleteTeam(null);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const confirmRemoveMember = async () => {
    setRemoveBusy(true);
    try {
      await tournamentApi.removeMember(tournament.id, removeMember.teamId, removeMember.userId);
      toast.success('Jugador quitado del equipo.');
      setRemoveMember(null);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRemoveBusy(false);
    }
  };

  const generate = async () => {
    setGenerateBusy(true);
    try {
      const result = await tournamentApi.generate(tournament.id);
      toast.success(`Fixture generado con ${result.fixtures?.length || 0} partidos.`);
      setGenerateOpen(false);
      setTab(tournament.format === 'knockout' ? 'bracket' : 'fixture');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerateBusy(false);
    }
  };

  const toggleMember = (playerId) => {
    setTeamForm((current) => ({
      ...current,
      member_ids: current.member_ids.includes(playerId)
        ? current.member_ids.filter((value) => value !== playerId)
        : [...current.member_ids, playerId],
    }));
  };

  const tabs = [
    { id: 'summary', label: 'Resumen', icon: 'info' },
    { id: 'teams', label: 'Equipos', icon: 'shield', count: teams.length },
    { id: 'fixture', label: 'Fixture', icon: 'list', count: fixtures.length },
    { id: 'standings', label: 'Tabla', icon: 'chart' },
    ...(tournament.format === 'knockout' ? [{ id: 'bracket', label: 'Cuadro', icon: 'trophy' }] : []),
  ];

  return (
    <div className="page tournament-detail">
      <PageHeader
        eyebrow={(
          <span className="page-header__eyebrow-inline">
            <Badge tone={statusTone(tournament.status)} dot>{statusLabel(tournament.status)}</Badge>
            <span>{tournament.format === 'league' ? 'Liga' : 'Eliminación directa'}</span>
          </span>
        )}
        title={tournament.name}
        subtitle={(
          <>
            <Icon name="pin" size={15} /> {tournament.location || 'Sede por definir'}
            {' · '}
            <Icon name="users" size={15} /> {teams.length}/{tournament.max_teams} equipos
            {' · '}Organiza {tournament.creator_name}
          </>
        )}
        actions={(
          <div className="page-header__actions-row">
            <LinkButton to="/app/tournaments" variant="ghost" icon="arrowLeft">Volver</LinkButton>
            {editable ? <Button variant="secondary" icon="edit" onClick={openEdit}>Editar</Button> : null}
            {permissions.can_manage && tournament.status === 'draft' ? (
              <Button variant="primary" icon="trophy" loading={saving} onClick={() => changeStatus('open', 'Inscripciones abiertas.')}>
                Abrir inscripciones
              </Button>
            ) : null}
            {permissions.can_manage && tournament.status === 'open' && fixtures.length === 0 ? (
              <Button variant="ghost" icon="edit" loading={saving} onClick={() => changeStatus('draft', 'El torneo volvió a borrador.')}>
                Volver a borrador
              </Button>
            ) : null}
            {permissions.can_generate ? (
              <Button variant="lime" icon="spark" onClick={() => setGenerateOpen(true)}>Generar fixture</Button>
            ) : null}
          </div>
        )}
      />

      {champion ? (
        <Alert tone="success" title="Torneo finalizado">
          <span className="champion-line">
            <Icon name="trophy" size={17} />
            Campeón: <strong>{champion}</strong>
          </span>
        </Alert>
      ) : null}

      {tournament.status === 'draft' ? (
        <Alert tone="info" title="Torneo en borrador">
          Configura los equipos y abre las inscripciones cuando estés listo. El fixture se genera con al menos dos equipos.
        </Alert>
      ) : null}

      <section className="mini-stats">
        <StatTile icon="shield" label="Equipos" value={teams.length} hint={`Cupo máximo ${tournament.max_teams}`} />
        <StatTile icon="list" label="Partidos" value={fixtures.length} hint={fixtures.length ? `${data.round_count} fechas` : 'Fixture pendiente'} tone="blue" />
        <StatTile icon="users" label="Jugadores" value={teams.reduce((sum, team) => sum + (team.members?.length || 0), 0)} hint={`${tournament.team_size} por equipo`} tone="violet" />
        <StatTile icon="star" label="Puntos" value={`${tournament.points_win}/${tournament.points_draw}`} hint="Victoria / empate" tone="amber" />
      </section>

      <Card className="tournament-progress">
        <div className="tournament-progress__copy">
          <span className="eyebrow">Preparación del torneo</span>
          <strong>{teams.length} de {tournament.max_teams} equipos inscritos</strong>
          <small>{fixtures.length ? 'El fixture ya está generado y los equipos están bloqueados.' : 'Puedes agregar o editar equipos antes de generar el fixture.'}</small>
        </div>
        <ProgressBar value={teams.length} max={tournament.max_teams} label="Cupo de equipos" />
      </Card>

      <Tabs tabs={tabs} active={tab} onChange={setTab} className="tournament-detail__tabs" />

      {tab === 'summary' ? (
        <div className="detail-grid">
          <Card className="detail-grid__main">
            <SectionHeader eyebrow="Presentación" title="Sobre el torneo" />
            <p className={tournament.description ? 'prose' : 'muted'}>
              {tournament.description || 'Este torneo todavía no tiene una descripción pública.'}
            </p>
            <div className="detail-facts">
              <div><span>Formato</span><strong>{tournament.format === 'league' ? 'Liga · todos contra todos' : 'Eliminación directa'}</strong></div>
              <div><span>Equipos</span><strong>{teams.length} de {tournament.max_teams}</strong></div>
              <div><span>Jugadores por equipo</span><strong>{tournament.team_size}</strong></div>
              <div><span>Inicio</span><strong>{tournament.start_date ? formatDate(tournament.start_date, { long: true }) : 'Por definir'}</strong></div>
              <div><span>Término</span><strong>{tournament.end_date ? formatDate(tournament.end_date, { long: true }) : 'Por definir'}</strong></div>
              <div><span>Reglas de puntaje</span><strong>{tournament.points_win} pts victoria · {tournament.points_draw} pts empate</strong></div>
              <div><span>Creado</span><strong>{formatDateTime(tournament.created_at)}</strong></div>
              <div><span>Última actualización</span><strong>{formatDateTime(tournament.updated_at)}</strong></div>
            </div>
          </Card>

          <div className="detail-grid__side">
            <Card>
              <SectionHeader eyebrow="Reglamento" title="Reglas del torneo" />
              {tournament.rules ? (
                <div className="rules-block">{tournament.rules}</div>
              ) : (
                <p className="muted">El organizador no ha publicado reglas adicionales. Se aplican las reglas generales de Futgool.</p>
              )}
            </Card>

            <Card>
              <SectionHeader eyebrow="Acciones" title="Administración" />
              <div className="stack stack--tight">
                {permissions.can_generate ? (
                  <Button variant="primary" icon="spark" onClick={() => setGenerateOpen(true)}>Generar fixture</Button>
                ) : null}
                {editable ? <Button variant="secondary" icon="edit" onClick={openEdit}>Editar configuración</Button> : null}
                {permissions.can_manage && !['finished', 'cancelled'].includes(tournament.status) ? (
                  <Button
                    variant="ghost"
                    icon="close"
                    loading={saving}
                    onClick={() => changeStatus('cancelled', 'Torneo cancelado.')}
                  >
                    Cancelar torneo
                  </Button>
                ) : null}
                {!permissions.can_manage ? (
                  <p className="muted">Solo el organizador o un administrador pueden modificar este torneo.</p>
                ) : null}
                {tournament.status === 'open' && fixtures.length === 0 ? (
                  <LinkButton to={`/app/matches?scope=upcoming`} variant="secondary" icon="ball">Ver partidos de la comunidad</LinkButton>
                ) : null}
              </div>
            </Card>

            {tournament.champion_name ? (
              <Card className="champion-card">
                <Icon name="trophy" size={30} />
                <span className="eyebrow">Campeón</span>
                <h3>{tournament.champion_name}</h3>
                <p>El torneo terminó y el cuadro quedó cerrado.</p>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === 'teams' ? (
        <div className="stack">
          <Card>
            <SectionHeader
              eyebrow="Participantes"
              title="Equipos inscritos"
              subtitle="Cada jugador puede pertenecer a un solo equipo por torneo."
              action={editable ? <Button variant="primary" size="sm" icon="plus" onClick={openTeam}>Inscribir equipo</Button> : null}
            />
            {teams.length === 0 ? (
              <EmptyState
                icon="shield"
                title="Sin equipos inscritos"
                text="Inscribe al menos dos equipos para poder generar el fixture."
                action={editable ? <Button variant="primary" icon="plus" onClick={openTeam}>Inscribir equipo</Button> : null}
              />
            ) : (
              <div className="tournament-teams">
                {teams.map((team) => (
                  <div className="tournament-team" key={team.id} style={{ '--team-color': team.color || '#1FD18A' }}>
                    <div className="tournament-team__head">
                      <span className="tournament-team__swatch" />
                      <div>
                        <strong>{team.name}</strong>
                        <small>{team.member_count} jugadores · Capitán {team.captain_name}</small>
                      </div>
                      {editable ? (
                        <div className="tournament-team__actions">
                          <Button size="xs" variant="secondary" icon="plus" onClick={() => openMembers(team)}>Agregar</Button>
                          <Button size="xs" variant="danger" icon="trash" onClick={() => setDeleteTeam(team)}>Eliminar</Button>
                        </div>
                      ) : null}
                    </div>

                    <ul className="tournament-team__members">
                      {(team.members || []).map((member) => (
                        <li key={member.id}>
                          <Avatar name={member.name} color={member.avatar_color} size="xs" />
                          <Link to={`/app/players/${member.id}`} className="tournament-team__member-name">{member.name}</Link>
                          <small>{positionLabel(member.position)}</small>
                          {member.is_captain ? <Badge tone="amber">Capitán</Badge> : null}
                          {editable && !member.is_captain ? (
                            <button
                              type="button"
                              className="icon-btn icon-btn--small"
                              aria-label={`Quitar a ${member.name}`}
                              onClick={() => setRemoveMember({ teamId: team.id, userId: member.id, name: member.name })}
                            >
                              <Icon name="close" size={14} />
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {!permissions.can_manage && fixtures.length > 0 ? (
            <Alert tone="info">Los equipos quedaron bloqueados cuando se generó el fixture.</Alert>
          ) : null}
        </div>
      ) : null}

      {tab === 'fixture' ? (
        <Card>
          <SectionHeader
            eyebrow="Calendario"
            title="Fixture del torneo"
            subtitle={tournament.format === 'league' ? 'Todos contra todos por fecha.' : 'Cruces de eliminación directa.'}
            action={permissions.can_generate ? <Button variant="primary" size="sm" icon="spark" onClick={() => setGenerateOpen(true)}>Generar fixture</Button> : null}
          />
          <FixtureList fixtures={fixtures} format={tournament.format} />
          {fixtures.length > 0 ? (
            <Alert tone="info">
              Los partidos del fixture se juegan desde el detalle de cada partido. El resultado actualiza automáticamente la tabla y el cuadro.
            </Alert>
          ) : null}
        </Card>
      ) : null}

      {tab === 'standings' ? (
        <Card>
          <SectionHeader
            eyebrow="Clasificación"
            title="Tabla de posiciones"
            subtitle={`Puntaje: ${tournament.points_win} por victoria y ${tournament.points_draw} por empate. Desempate por diferencia de goles y goles a favor.`}
          />
          <StandingsTable standings={standings} />
        </Card>
      ) : null}

      {tab === 'bracket' && tournament.format === 'knockout' ? (
        <Card>
          <SectionHeader
            eyebrow="Eliminación directa"
            title="Cuadro del torneo"
            subtitle="Los ganadores avanzan automáticamente a la siguiente ronda al finalizar cada partido."
          />
          <BracketView bracket={bracket} format={tournament.format} />
        </Card>
      ) : null}

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Editar torneo"
        subtitle="Los cambios de formato quedan bloqueados después de generar el fixture."
        size="lg"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancelar</Button>
            <Button variant="primary" icon="check" loading={saving} onClick={submitEdit}>Guardar cambios</Button>
          </>
        )}
      >
        {editError ? <Alert tone="danger" title="No pudimos guardar el torneo">{editError.message}</Alert> : null}
        <form className="stack-form" onSubmit={submitEdit}>
          <Input
            label="Nombre del torneo"
            value={editForm.name}
            error={fieldError(editError, 'name')}
            maxLength={120}
            onChange={(event) => updateEdit({ name: event.target.value })}
            required
          />
          <Textarea
            label="Descripción"
            rows={3}
            maxLength={2000}
            value={editForm.description}
            error={fieldError(editError, 'description')}
            onChange={(event) => updateEdit({ description: event.target.value })}
          />
          <div className="form-grid">
            <Select label="Formato" value={editForm.format} onChange={(event) => updateEdit({ format: event.target.value })}>
              <option value="league">Liga (todos contra todos)</option>
              <option value="knockout">Eliminación directa</option>
            </Select>
            <Input
              label="Máximo de equipos"
              type="number"
              min="2"
              max="32"
              value={editForm.max_teams}
              error={fieldError(editError, 'max_teams')}
              onChange={(event) => updateEdit({ max_teams: event.target.value })}
              required
            />
            <Input
              label="Jugadores por equipo"
              type="number"
              min="1"
              max="20"
              value={editForm.team_size}
              error={fieldError(editError, 'team_size')}
              onChange={(event) => updateEdit({ team_size: event.target.value })}
              required
            />
            <Input
              label="Sede"
              icon="pin"
              maxLength={150}
              value={editForm.location}
              error={fieldError(editError, 'location')}
              onChange={(event) => updateEdit({ location: event.target.value })}
            />
            <Input
              label="Fecha de inicio"
              type="date"
              value={editForm.start_date}
              error={fieldError(editError, 'start_date')}
              onChange={(event) => updateEdit({ start_date: event.target.value })}
            />
            <Input
              label="Fecha de término"
              type="date"
              value={editForm.end_date}
              error={fieldError(editError, 'end_date')}
              onChange={(event) => updateEdit({ end_date: event.target.value })}
            />
            <Input
              label="Puntos por victoria"
              type="number"
              min="0"
              max="9"
              value={editForm.points_win}
              error={fieldError(editError, 'points_win')}
              onChange={(event) => updateEdit({ points_win: event.target.value })}
            />
            <Input
              label="Puntos por empate"
              type="number"
              min="0"
              max="9"
              value={editForm.points_draw}
              error={fieldError(editError, 'points_draw')}
              onChange={(event) => updateEdit({ points_draw: event.target.value })}
            />
          </div>
          <Textarea
            label="Reglas del torneo"
            rows={4}
            maxLength={3000}
            value={editForm.rules}
            error={fieldError(editError, 'rules')}
            onChange={(event) => updateEdit({ rules: event.target.value })}
          />
        </form>
      </Modal>

      <Modal
        open={teamOpen}
        onClose={() => setTeamOpen(false)}
        title="Inscribir equipo"
        subtitle="El capitán queda agregado automáticamente. Puedes sumar jugadores ahora o después."
        size="lg"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setTeamOpen(false)}>Cancelar</Button>
            <Button variant="primary" icon="plus" loading={teamSaving} onClick={submitTeam}>Inscribir equipo</Button>
          </>
        )}
      >
        {teamError ? <Alert tone="danger" title="No pudimos inscribir el equipo">{teamError.message}</Alert> : null}
        <form className="stack-form" onSubmit={submitTeam}>
          <div className="form-grid">
            <Input
              label="Nombre del equipo"
              placeholder="Ej: Los Cóndores FC"
              value={teamForm.name}
              error={fieldError(teamError, 'name')}
              maxLength={80}
              onChange={(event) => setTeamForm({ ...teamForm, name: event.target.value })}
              required
            />
            <Input
              label="Color del equipo"
              type="color"
              value={teamForm.color}
              onChange={(event) => setTeamForm({ ...teamForm, color: event.target.value })}
            />
            <Select
              label="Capitán"
              value={teamForm.captain_id}
              onChange={(event) => setTeamForm({ ...teamForm, captain_id: event.target.value })}
            >
              <option value={user?.id}>{user?.name} (yo)</option>
              {availablePlayers.map((player) => (
                <option key={player.id} value={player.id}>{player.name} · {positionLabel(player.position)}</option>
              ))}
            </Select>
          </div>

          <div className="player-picker">
            <div className="player-picker__head">
              <strong>Jugadores adicionales</strong>
              <span>{teamForm.member_ids.length} seleccionados</span>
            </div>
            {playersApi.loading ? <LoadingState compact label="Cargando jugadores…" /> : null}
            {availablePlayers.length === 0 ? (
              <p className="muted">No quedan jugadores disponibles: todos están inscritos en otro equipo de este torneo.</p>
            ) : (
              <div className="player-picker__list">
                {availablePlayers.map((player) => {
                  const checked = teamForm.member_ids.includes(player.id);
                  return (
                    <label className={`player-pick ${checked ? 'player-pick--on' : ''}`} key={player.id}>
                      <input type="checkbox" checked={checked} onChange={() => toggleMember(player.id)} />
                      <Avatar name={player.name} color={player.avatar_color} size="xs" />
                      <span>
                        <strong>{player.name}</strong>
                        <small>{positionLabel(player.position)} · {player.matches_played || 0} PJ</small>
                      </span>
                      <span className="player-pick__check"><Icon name="check" size={14} /></span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(memberTeam)}
        onClose={() => setMemberTeam(null)}
        title={memberTeam ? `Agregar jugadores a ${memberTeam.name}` : 'Agregar jugadores'}
        subtitle="Solo se listan jugadores que aún no pertenecen a otro equipo de este torneo."
        size="lg"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setMemberTeam(null)}>Cancelar</Button>
            <Button variant="primary" icon="plus" loading={memberSaving} disabled={!memberForm.length} onClick={submitMembers}>
              Agregar {memberForm.length || ''}
            </Button>
          </>
        )}
      >
        {playersApi.loading ? <LoadingState compact label="Cargando jugadores…" /> : null}
        {availablePlayers.length === 0 ? (
          <p className="muted">No hay jugadores disponibles para agregar.</p>
        ) : (
          <div className="player-picker__list">
            {availablePlayers.map((player) => {
              const checked = memberForm.includes(player.id);
              return (
                <label className={`player-pick ${checked ? 'player-pick--on' : ''}`} key={player.id}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => setMemberForm((current) => (
                      current.includes(player.id) ? current.filter((value) => value !== player.id) : [...current, player.id]
                    ))}
                  />
                  <Avatar name={player.name} color={player.avatar_color} size="xs" />
                  <span>
                    <strong>{player.name}</strong>
                    <small>{positionLabel(player.position)} · {player.matches_played || 0} PJ</small>
                  </span>
                  <span className="player-pick__check"><Icon name="check" size={14} /></span>
                </label>
              );
            })}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTeam)}
        onClose={() => setDeleteTeam(null)}
        onConfirm={confirmDeleteTeam}
        title="¿Eliminar equipo del torneo?"
        text={deleteTeam ? `Se quitará ${deleteTeam.name} y su plantilla. Esta acción no se puede deshacer.` : ''}
        confirmLabel="Eliminar equipo"
        loading={deleteBusy}
      />

      <ConfirmDialog
        open={Boolean(removeMember)}
        onClose={() => setRemoveMember(null)}
        onConfirm={confirmRemoveMember}
        title="¿Quitar jugador del equipo?"
        text={removeMember ? `${removeMember.name} dejará de pertenecer a este equipo del torneo.` : ''}
        confirmLabel="Quitar jugador"
        loading={removeBusy}
      />

      <Modal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        title="Generar fixture"
        subtitle="El fixture se crea una sola vez y bloquea la edición de equipos."
        size="sm"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setGenerateOpen(false)}>Cancelar</Button>
            <Button variant="lime" icon="spark" loading={generateBusy} onClick={generate}>Generar ahora</Button>
          </>
        )}
      >
        <p className="muted">
          Se crearán los cruces para <strong>{teams.length} equipos</strong> en formato{' '}
          <strong>{tournament.format === 'league' ? 'liga' : 'eliminación directa'}</strong>. Los partidos quedarán programados y podrás abrirlos para inscribir jugadores, asignar árbitro y registrar resultados.
        </p>
        {teams.length < 2 ? <Alert tone="danger">Necesitas al menos dos equipos para generar el fixture.</Alert> : null}
        {tournament.format === 'knockout' && teams.length % 2 !== 0 ? (
          <Alert tone="warning">Con un número impar de equipos, el cuadro asignará un pase directo al mejor clasificado disponible.</Alert>
        ) : null}
      </Modal>
    </div>
  );
}
