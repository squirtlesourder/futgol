import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { matchApi } from '../api';
import { useApi, useDocumentTitle } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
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
  Tabs,
  Textarea,
} from '../components/ui';
import {
  BalancePreview,
  EventForm,
  EventTimeline,
  QrPanel,
  RatingPanel,
  ScoreBoard,
  TeamPanel,
} from '../components/domain';
import {
  formatDate,
  formatDateTime,
  formatRating,
  formatTime,
  positionLabel,
  relativeDate,
  statusLabel,
  statusTone,
} from '../utils/format';

export function MatchDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, loading, error, reload } = useApi(() => matchApi.get(id), [id]);
  const [tab, setTab] = useState(location.hash === '#ratings' ? 'ratings' : 'summary');
  const [action, setAction] = useState(null);
  const [eventBusy, setEventBusy] = useState(null);
  const [attendanceBusy, setAttendanceBusy] = useState(null);
  const [confirmUnregister, setConfirmUnregister] = useState(false);
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [finalScore, setFinalScore] = useState({ home_score: '0', away_score: '0', penalty_home: '', penalty_away: '' });
  const [cancelReason, setCancelReason] = useState('');

  const match = data?.match;
  useDocumentTitle(match?.title || 'Partido');

  useEffect(() => {
    if (location.hash === '#ratings') setTab('ratings');
  }, [location.hash]);

  if (loading) return <LoadingState label="Cargando partido…" />;
  if (error) return <ErrorState error={error} onRetry={reload} title="No pudimos cargar el partido" />;
  if (!match) return <EmptyState icon="ball" title="Partido no encontrado" action={<LinkButton to="/app/matches" variant="secondary">Volver a partidos</LinkButton>} />;

  const permissions = data.permissions || {};
  const participants = data.participants || [];
  const confirmed = participants.filter((participant) => participant.status === 'confirmed');
  const waitlist = participants.filter((participant) => participant.status === 'waitlist');
  const teams = data.teams || [];
  const events = data.events || [];
  const myRegistration = data.my_registration;
  const counts = data.counts || { confirmed: confirmed.length, waitlist: waitlist.length, checked_in: 0 };
  const tournament = data.tournament;
  const isFinished = match.status === 'finished';
  const isCancelled = match.status === 'cancelled';
  const canRegister = match.status === 'scheduled' && !myRegistration;
  const registrationClosed = match.registration_closes_at && new Date(String(match.registration_closes_at).replace(' ', 'T')) < new Date();
  const balance = match.balance_meta || data.balance_meta;

  const register = async () => {
    setAction('register');
    try {
      const result = await matchApi.register(match.id, {});
      toast.success(result.message);
      if (tab !== 'summary') setTab('players');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAction(null);
    }
  };

  const unregister = async () => {
    setAction('unregister');
    try {
      const result = await matchApi.unregister(match.id);
      toast.success(result.message);
      setConfirmUnregister(false);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAction(null);
    }
  };

  const startMatch = async () => {
    setAction('start');
    try {
      const result = await matchApi.start(match.id);
      toast.success(result.message);
      setTab('events');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAction(null);
    }
  };

  const finalize = async (event) => {
    event.preventDefault();
    setAction('finalize');
    try {
      const payload = {
        home_score: Number(finalScore.home_score),
        away_score: Number(finalScore.away_score),
      };
      if (match.tournament_format === 'knockout') {
        payload.penalty_home = finalScore.penalty_home === '' ? null : Number(finalScore.penalty_home);
        payload.penalty_away = finalScore.penalty_away === '' ? null : Number(finalScore.penalty_away);
      }
      await matchApi.finalize(match.id, payload);
      toast.success('Partido finalizado. Ya se pueden registrar evaluaciones.');
      setFinalizeOpen(false);
      setTab('ratings');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAction(null);
    }
  };

  const cancelMatch = async (event) => {
    event.preventDefault();
    setAction('cancel');
    try {
      await matchApi.cancel(match.id, { reason: cancelReason.trim() || null });
      toast.success('Partido cancelado.');
      setCancelOpen(false);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAction(null);
    }
  };

  const markAttendance = async (participant, checked) => {
    const key = `${participant.id}-${checked}`;
    setAttendanceBusy(key);
    try {
      const result = await matchApi.attendance(match.id, { user_id: participant.id, checked_in: checked });
      toast.success(result.message);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAttendanceBusy(null);
    }
  };

  const validateEvent = async (eventId, status) => {
    setEventBusy(`${status === 'validated' ? 'v' : 'r'}-${eventId}`);
    try {
      const result = await matchApi.validateEvent(match.id, eventId, status);
      toast.success(result.message);
      setTab('events');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEventBusy(null);
    }
  };

  const deleteEvent = async (eventId) => {
    setEventBusy(`d-${eventId}`);
    try {
      const result = await matchApi.deleteEvent(match.id, eventId);
      toast.success(result.message);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEventBusy(null);
    }
  };

  const tabs = [
    { id: 'summary', label: 'Resumen', icon: 'info' },
    { id: 'players', label: 'Jugadores', icon: 'users', count: counts.confirmed + counts.waitlist },
    { id: 'teams', label: 'Equipos', icon: 'shield', count: teams.length },
    { id: 'events', label: 'Eventos', icon: 'whistle', count: events.length },
    ...(permissions.can_manage ? [{ id: 'qr', label: 'Asistencia QR', icon: 'qr' }] : []),
    ...(isFinished ? [{ id: 'ratings', label: 'Evaluaciones', icon: 'star' }] : []),
  ];

  return (
    <div className="page match-detail">
      <PageHeader
        eyebrow={(
          <span className="page-header__eyebrow-inline">
            <Badge tone={statusTone(match.status)} dot>{statusLabel(match.status)}</Badge>
            <span>{formatDateTime(match.match_date)}</span>
          </span>
        )}
        title={match.title}
        subtitle={<><Icon name="pin" size={15} /> {match.location} · Organiza {match.organizer_name}{match.referee_name ? ` · Árbitro: ${match.referee_name}` : ''}</>}
        actions={(
          <div className="page-header__actions-row">
            <LinkButton to="/app/matches" variant="ghost" icon="arrowLeft">Volver</LinkButton>
            {permissions.can_manage && !isCancelled && (!isFinished || user?.role === 'admin') ? (
              <LinkButton to={`/app/matches/${match.id}/edit`} variant="secondary" icon="edit">Editar</LinkButton>
            ) : null}
            {canRegister ? (
              <Button variant="primary" icon="plus" loading={action === 'register'} onClick={register}>
                {registrationClosed ? 'Inscribirme (plazo cerrado)' : 'Inscribirme'}
              </Button>
            ) : null}
            {myRegistration ? (
              <Button variant="ghost" icon="close" loading={action === 'unregister'} onClick={() => setConfirmUnregister(true)}>
                Cancelar inscripción
              </Button>
            ) : null}
          </div>
        )}
      />

      {isCancelled ? (
        <Alert tone="danger" title="Partido cancelado">
          {match.cancelled_reason || 'El organizador canceló este partido sin indicar un motivo.'}
        </Alert>
      ) : null}

      {myRegistration ? (
        <Alert tone={myRegistration.status === 'confirmed' ? 'success' : 'warning'} title={myRegistration.status === 'confirmed' ? 'Estás confirmado' : 'Estás en lista de espera'}>
          {myRegistration.status === 'confirmed'
            ? 'Tu cupo está asegurado. Marca tu asistencia cuando llegues a la cancha.'
            : 'Si alguien cancela, ascenderás automáticamente en orden de inscripción.'}
        </Alert>
      ) : null}

      <Card className="match-detail__board">
        <ScoreBoard match={match} teams={teams} />
        <div className="match-detail__actions">
          {permissions.can_start ? (
            <Button variant="primary" icon="whistle" loading={action === 'start'} onClick={startMatch}>Iniciar partido</Button>
          ) : null}
          {permissions.can_finalize ? (
            <Button variant="primary" icon="flag" onClick={() => setFinalizeOpen(true)}>Finalizar partido</Button>
          ) : null}
          {permissions.can_cancel ? (
            <Button variant="danger" icon="close" onClick={() => setCancelOpen(true)}>Cancelar partido</Button>
          ) : null}
          {myRegistration?.status === 'confirmed' && ['scheduled', 'in_progress'].includes(match.status) ? (
            <Button
              variant={myRegistration.checked_in ? 'secondary' : 'lime'}
              icon={myRegistration.checked_in ? 'check' : 'pin'}
              loading={attendanceBusy === `${user.id}-${!myRegistration.checked_in}`}
              onClick={() => markAttendance(myRegistration, !myRegistration.checked_in)}
            >
              {myRegistration.checked_in ? 'Asistencia confirmada' : 'Confirmar mi asistencia'}
            </Button>
          ) : null}
          {tournament ? (
            <LinkButton to={`/app/tournaments/${tournament.id}`} variant="secondary" icon="trophy">
              {tournament.name}
            </LinkButton>
          ) : null}
        </div>
      </Card>

      <Tabs tabs={tabs} active={tab} onChange={setTab} className="match-detail__tabs" />

      {tab === 'summary' ? (
        <div className="detail-grid">
          <Card className="detail-grid__main">
            <SectionHeader eyebrow="Información" title="Detalles del partido" />
            <div className="detail-facts">
              <div><span>Fecha</span><strong>{formatDate(match.match_date, { long: true })} · {formatTime(match.match_date)}</strong></div>
              <div><span>Estado</span><strong>{statusLabel(match.status)}</strong></div>
              <div><span>Cancha</span><strong>{match.location}</strong></div>
              <div><span>Organizador</span><strong>{match.organizer_name}</strong></div>
              <div><span>Árbitro</span><strong>{match.referee_name || 'Sin asignar'}</strong></div>
              <div><span>Formato</span><strong>{match.team_size} por equipo · {match.max_players} cupos</strong></div>
              <div><span>Cierre de inscripción</span><strong>{match.registration_closes_at ? formatDateTime(match.registration_closes_at) : 'Sin cierre definido'}</strong></div>
              <div><span>Creado</span><strong>{formatDateTime(match.created_at)}</strong></div>
            </div>

            {match.description ? (
              <div className="detail-description">
                <h4>Descripción</h4>
                <p>{match.description}</p>
              </div>
            ) : null}

            {balance ? (
              <div className="balance-note">
                <div className="balance-note__head">
                  <Icon name="spark" size={17} />
                  <strong>Formación generada</strong>
                  <Badge tone={balance.fallback ? 'amber' : 'lime'}>{balance.fallback ? 'Con respaldo' : balance.method === 'manual' ? 'Manual' : 'Balanceada'}</Badge>
                  {balance.spread !== undefined ? <span>Diferencia {Number(balance.spread).toFixed(2)}</span> : null}
                </div>
                <ul>
                  {(balance.explanation || []).map((line) => <li key={line}>{line}</li>)}
                </ul>
                {balance.generated_at ? <small>Generada el {formatDateTime(balance.generated_at)}</small> : null}
              </div>
            ) : null}
          </Card>

          <div className="detail-grid__side">
            <Card>
              <SectionHeader eyebrow="Convocatoria" title="Cupos y asistencia" />
              <div className="match-metrics">
                <div><strong>{counts.confirmed}</strong><span>confirmados</span></div>
                <div><strong>{counts.waitlist}</strong><span>en espera</span></div>
                <div><strong>{counts.checked_in}</strong><span>presentes</span></div>
              </div>
              <div className="capacity-block">
                <div className="capacity-block__label">
                  <span>Cupo ocupado</span>
                  <strong>{counts.confirmed}/{match.max_players}</strong>
                </div>
                <div className="progress__track">
                  <div className="progress__fill progress__fill--lime" style={{ width: `${Math.min(100, (counts.confirmed / match.max_players) * 100)}%` }} />
                </div>
              </div>
              {waitlist.length ? (
                <Button variant="secondary" size="sm" onClick={() => setTab('players')}>Ver lista de espera ({waitlist.length})</Button>
              ) : null}
            </Card>

            <Card>
              <SectionHeader eyebrow="Eventos" title="Resumen del juego" />
              {events.length ? (
                <ul className="event-summary">
                  {Object.entries(events.reduce((acc, event) => {
                    acc[event.type] = (acc[event.type] || 0) + 1;
                    return acc;
                  }, {})).map(([type, count]) => (
                    <li key={type}><span>{type === 'goal' ? 'Goles' : type === 'own_goal' ? 'Autogoles' : type === 'yellow_card' ? 'Amarillas' : 'Rojas'}</span><strong>{count}</strong></li>
                  ))}
                  <li><span>Pendientes de validación</span><strong className={data.pending_events ? 'text-amber' : ''}>{data.pending_events || 0}</strong></li>
                </ul>
              ) : <p className="muted">Sin eventos registrados.</p>}
              {data.pending_events > 0 ? <Alert tone="warning">Valida o rechaza los eventos pendientes antes de finalizar el partido.</Alert> : null}
            </Card>

            {data.rating_summary?.length || data.match_rating ? (
              <Card>
                <SectionHeader eyebrow="Reputación" title="Mejor evaluados" action={isFinished ? <button type="button" className="inline-link" onClick={() => setTab('ratings')}>Ver todo</button> : null} />
                <ul className="top-ratings">
                  {(data.ratings_summary || []).slice(0, 5).map((row) => (
                    <li key={row.rated_id}>
                      <Avatar name={row.name} color={row.avatar_color} size="xs" />
                      <span>{row.name}</span>
                      <strong><Icon name="star" size={12} /> {formatRating(row.avg_score)}</strong>
                    </li>
                  ))}
                </ul>
                {data.match_rating ? <p className="muted">Promedio general del partido: {formatRating(data.match_rating)}</p> : null}
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === 'players' ? (
        <Card>
          <SectionHeader
            eyebrow="Convocatoria"
            title="Jugadores confirmados"
            subtitle={`${counts.confirmed} de ${match.max_players} cupos · ${counts.checked_in} presentes`}
            action={<Link to="/app/players" className="inline-link">Explorar jugadores <Icon name="arrowRight" size={15} /></Link>}
          />
          {confirmed.length === 0 ? (
            <EmptyState icon="users" title="Todavía no hay confirmados" text="Sé el primero en inscribirte a este partido." />
          ) : (
            <ul className="participant-list">
              {confirmed.map((participant) => {
                const mine = Number(participant.id) === Number(user?.id);
                return (
                  <li className="participant" key={participant.registration_id}>
                    <Avatar name={participant.name} color={participant.avatar_color} size="sm" />
                    <div className="participant__main">
                      <div className="participant__name">
                        <Link to={`/app/players/${participant.id}`}>{participant.name}</Link>
                        {mine ? <Badge tone="lime">Tú</Badge> : null}
                        {participant.checked_in ? <Badge tone="blue" dot>Presente</Badge> : <Badge tone="neutral">Sin marcar</Badge>}
                      </div>
                      <small>{positionLabel(participant.position)} · {formatRating(participant.avg_rating)} promedio · {participant.goals} goles</small>
                    </div>
                    {permissions.can_manage && ['scheduled', 'in_progress'].includes(match.status) ? (
                      <Button
                        size="xs"
                        variant={participant.checked_in ? 'ghost' : 'secondary'}
                        icon={participant.checked_in ? 'close' : 'check'}
                        loading={attendanceBusy === `${participant.id}-${!participant.checked_in}`}
                        onClick={() => markAttendance(participant, !participant.checked_in)}
                      >
                        {participant.checked_in ? 'Quitar' : 'Presente'}
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          {waitlist.length ? (
            <>
              <SectionHeader eyebrow="Sustituciones" title="Lista de espera" subtitle="Ascienden automáticamente si se libera un cupo." className="section-header--spaced" />
              <ul className="participant-list participant-list--waitlist">
                {waitlist.map((participant, index) => (
                  <li className="participant" key={participant.registration_id}>
                    <span className="participant__position">{index + 1}</span>
                    <Avatar name={participant.name} color={participant.avatar_color} size="sm" />
                    <div className="participant__main">
                      <div className="participant__name">
                        <Link to={`/app/players/${participant.id}`}>{participant.name}</Link>
                        <Badge tone="amber">En espera</Badge>
                      </div>
                      <small>{positionLabel(participant.position)} · Inscrito {relativeDate(participant.registered_at)}</small>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Card>
      ) : null}

      {tab === 'teams' ? (
        <div className="stack">
          <Card>
            <SectionHeader
              eyebrow="Formación"
              title="Equipos del partido"
              subtitle={permissions.can_balance ? 'Puedes recalcular la formación antes de iniciar el partido.' : 'Formación definida por el organizador o el algoritmo de balanceo.'}
            />
            <TeamPanel teams={teams} />
          </Card>

          {permissions.can_balance ? (
            <Card>
              <SectionHeader
                eyebrow="Balanceo"
                title="Generar equipos equilibrados"
                subtitle="Se usa el rating ajustado con suavizado bayesiano y se reparten los porteros entre equipos."
              />
              <BalancePreview matchId={match.id} onApplied={reload} />
            </Card>
          ) : null}

          {permissions.can_manage && match.status === 'scheduled' ? (
            <Alert tone="info" title="Formación manual disponible por API">
              La formación manual está protegida en la API (<code>POST /matches/{match.id}/teams/manual</code>) y valida que cada jugador esté confirmado y no se repita. En esta pantalla se ofrece el balanceo automático para evitar errores de cupo.
            </Alert>
          ) : null}
        </div>
      ) : null}

      {tab === 'events' ? (
        <div className="stack">
          <Card>
            <SectionHeader
              eyebrow="Minuto a minuto"
              title="Eventos del partido"
              subtitle={match.status === 'in_progress' ? 'Los eventos pendientes deben validarse antes de finalizar.' : 'El historial queda disponible para el acta del partido.'}
              action={data.pending_events > 0 ? <Badge tone="amber">{data.pending_events} pendientes</Badge> : null}
            />
            <EventTimeline
              events={events}
              permissions={permissions}
              myId={user?.id}
              onValidate={validateEvent}
              onDelete={deleteEvent}
              busyId={eventBusy}
            />
          </Card>

          {permissions.can_manage && match.status === 'in_progress' ? (
            <Card>
              <SectionHeader eyebrow="Registro" title="Agregar evento" subtitle="Solo el organizador, árbitro o administrador pueden registrar eventos." />
              <EventForm matchId={match.id} participants={confirmed} teams={teams} onSaved={reload} />
            </Card>
          ) : null}

          {match.status !== 'in_progress' ? (
            <Alert tone="info">
              Los eventos solo pueden registrarse cuando el partido está <strong>en juego</strong>.
            </Alert>
          ) : null}
        </div>
      ) : null}

      {tab === 'qr' && permissions.can_manage ? (
        <Card>
          <SectionHeader
            eyebrow="Control de asistencia"
            title="Códigos QR por equipo"
            subtitle="Cada código es de un solo uso. Al validarlo se marcan los jugadores del equipo como presentes."
          />
          <QrPanel matchId={match.id} teams={teams} qrCodes={data.qr_codes || []} onChanged={reload} />
        </Card>
      ) : null}

      {tab === 'ratings' && isFinished ? (
        <Card>
          <SectionHeader
            eyebrow="Reputación"
            title="Evaluaciones del partido"
            subtitle="Solo los jugadores confirmados pueden calificar a sus compañeros con 1 a 5 estrellas."
          />
          <RatingPanel matchId={match.id} participants={confirmed} myId={user?.id} canRate={Boolean(permissions.can_rate)} onChanged={reload} />
        </Card>
      ) : null}

      <ConfirmDialog
        open={confirmUnregister}
        onClose={() => setConfirmUnregister(false)}
        onConfirm={unregister}
        title="¿Cancelar tu inscripción?"
        text={myRegistration?.status === 'confirmed'
          ? 'Si estás confirmado, el primer jugador en lista de espera ocupará tu cupo automáticamente.'
          : 'Saldrás de la lista de espera de este partido.'}
        confirmLabel="Sí, cancelar mi cupo"
        loading={action === 'unregister'}
      />

      <Modal
        open={finalizeOpen}
        onClose={() => setFinalizeOpen(false)}
        title="Finalizar partido"
        subtitle="El marcador queda bloqueado y se habilitan las evaluaciones."
        footer={(
          <>
            <Button variant="ghost" onClick={() => setFinalizeOpen(false)}>Cancelar</Button>
            <Button variant="primary" icon="flag" loading={action === 'finalize'} onClick={finalize}>Guardar marcador</Button>
          </>
        )}
      >
        <form className="form-grid" onSubmit={finalize}>
          <Input
            label="Goles equipo local"
            type="number"
            min="0"
            max="99"
            value={finalScore.home_score}
            onChange={(event) => setFinalScore({ ...finalScore, home_score: event.target.value })}
            required
          />
          <Input
            label="Goles equipo visitante"
            type="number"
            min="0"
            max="99"
            value={finalScore.away_score}
            onChange={(event) => setFinalScore({ ...finalScore, away_score: event.target.value })}
            required
          />
          {match.tournament_format === 'knockout' ? (
            <>
              <Input
                label="Penales local (si empatan)"
                type="number"
                min="0"
                max="99"
                value={finalScore.penalty_home}
                onChange={(event) => setFinalScore({ ...finalScore, penalty_home: event.target.value })}
              />
              <Input
                label="Penales visitante"
                type="number"
                min="0"
                max="99"
                value={finalScore.penalty_away}
                onChange={(event) => setFinalScore({ ...finalScore, penalty_away: event.target.value })}
              />
            </>
          ) : null}
        </form>
        {data.pending_events > 0 ? (
          <Alert tone="warning" title="Hay eventos pendientes">
            La API rechazará la finalización hasta que valides o rechaces los {data.pending_events} eventos pendientes.
          </Alert>
        ) : null}
        <p className="muted">El marcador debe coincidir con el acta del árbitro. Los eventos validados ya suman a las estadísticas del jugador.</p>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancelar partido"
        subtitle="Los inscritos verán el partido como cancelado. Esta acción no elimina el historial."
        footer={(
          <>
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>Volver</Button>
            <Button variant="danger" icon="close" loading={action === 'cancel'} onClick={cancelMatch}>Cancelar partido</Button>
          </>
        )}
      >
        <Textarea
          label="Motivo (opcional)"
          rows={3}
          maxLength={255}
          placeholder="Ej: Cancha no disponible por lluvia."
          value={cancelReason}
          onChange={(event) => setCancelReason(event.target.value)}
        />
      </Modal>
    </div>
  );
}
