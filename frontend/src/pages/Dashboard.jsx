import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi, matchApi } from '../api';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Icon,
  LinkButton,
  LoadingState,
  PageHeader,
  ProgressBar,
  SectionHeader,
  Stars,
  StatTile,
} from '../components/ui';
import { MatchCard } from '../components/domain';
import { QuickActionCard } from '../components/layout/AppLayout';
import {
  formatDate,
  formatDateTime,
  formatRating,
  formatTime,
  positionLabel,
  relativeDate,
  roleLabel,
  roleTone,
  statusLabel,
  statusTone,
  timeAgo,
} from '../utils/format';

const EVENT_LABEL = {
  goal: 'Gol',
  own_goal: 'Autogol',
  yellow_card: 'Tarjeta amarilla',
  red_card: 'Tarjeta roja',
};

const EVENT_ICON = {
  goal: 'ball',
  own_goal: 'flag',
  yellow_card: 'alert',
  red_card: 'alert',
};

const QR_RESULT = {
  success: { label: 'Válido', tone: 'lime' },
  invalid: { label: 'Inválido', tone: 'red' },
  forbidden: { label: 'Sin permiso', tone: 'red' },
  revoked: { label: 'Revocado', tone: 'amber' },
  already_used: { label: 'Ya usado', tone: 'amber' },
  expired: { label: 'Expirado', tone: 'amber' },
};

function RoleBanner({ profile, tone }) {
  return (
    <div className={`role-banner role-banner--${tone}`}>
      <span className="role-banner__icon"><Icon name={profile.icon || 'spark'} size={18} /></span>
      <span className="role-banner__copy">
        <strong>{profile.label || 'Sesión activa'}</strong>
        <small>{profile.tagline || 'Tu panel se adapta a tu rol.'}</small>
      </span>
      <span className="role-banner__scope">{profile.headline || 'Panel'}</span>
    </div>
  );
}

function ProfileCard({ user, stats }) {
  return (
    <Card className="dashboard__section dashboard__profile-card">
      <div className="dashboard__profile-head">
        <span className="avatar avatar--lg" style={{ '--avatar-color': user?.profile?.avatar_color || 'var(--lime)' }}>
          <span>{(user?.name || 'U').split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
        </span>
        <div>
          <strong>{user?.name}</strong>
          <small>{positionLabel(user?.profile?.position)} · {user?.profile?.city || 'Sin ciudad'}</small>
        </div>
      </div>
      <div className="dashboard__profile-rating">
        <Stars value={Number(stats.avg_rating) || 0} size={18} />
        <span>{formatRating(stats.avg_rating)} promedio</span>
      </div>
      <LinkButton to="/app/profile" variant="secondary" size="sm" icon="edit">Editar mi perfil</LinkButton>
    </Card>
  );
}

function EventQueue({ events, onValidate, busyId, emptyText }) {
  if (!events.length) {
    return (
      <div className="dashboard-empty">
        <Icon name="check" size={26} />
        <p>{emptyText}</p>
      </div>
    );
  }

  return (
    <ul className="event-queue">
      {events.map((event) => {
        const tone = event.type === 'goal' ? 'lime' : event.type === 'own_goal' ? 'amber' : 'red';
        return (
          <li key={event.id} className="event-queue__row">
            <span className={`event-queue__icon event-queue__icon--${tone}`}>
              <Icon name={EVENT_ICON[event.type] || 'ball'} size={16} />
            </span>
            <span className="event-queue__copy">
              <strong>{EVENT_LABEL[event.type] || event.type} · {event.player_name}</strong>
              <small>
                {event.match_title}
                {event.team_name ? ` · ${event.team_name}` : ''}
                {event.minute ? ` · ${event.minute}'` : ''}
              </small>
              <small className="event-queue__meta">
                Registrado por {event.created_by_name || 'sistema'} · {timeAgo(event.created_at)}
              </small>
            </span>
            <span className="event-queue__actions">
              <Button
                size="sm"
                variant="lime"
                icon="check"
                loading={busyId === event.id}
                onClick={() => onValidate(event, 'validated')}
              >
                Validar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busyId === event.id}
                onClick={() => onValidate(event, 'rejected')}
              >
                Rechazar
              </Button>
              <Link to={`/app/matches/${event.match_id}`} className="inline-link">
                Ver partido <Icon name="arrowRight" size={14} />
              </Link>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => dashboardApi.get(), []);
  const [busyEvent, setBusyEvent] = useState(null);

  if (loading) return <LoadingState label="Armando tu tablero…" />;
  if (error) return <ErrorState error={error} onRetry={reload} title="No pudimos cargar tu panel" />;

  const role = data?.role || user?.role || 'player';
  const profile = data?.role_profile || {};
  const tone = roleTone(role);
  const stats = data?.stats || {};
  const summary = data?.summary || {};
  const upcoming = data?.upcoming_matches || [];
  const recommended = data?.recommended_matches || [];
  const pending = data?.pending_ratings || [];
  const recent = data?.recent_results || [];
  const clans = data?.my_clans || [];
  const tournaments = data?.tournaments || [];

  const assigned = data?.assigned_matches || [];
  const pendingEvents = data?.pending_events_queue || [];
  const recentValidations = data?.recent_validations || [];
  const kpis = data?.admin_kpis || {};
  const auditFeed = data?.audit_feed || [];
  const qrFeed = data?.qr_feed || [];

  const winRate = stats.matches_played ? Math.round((Number(stats.wins) / Number(stats.matches_played)) * 100) : 0;
  const liveAssigned = assigned.filter((match) => match.status === 'in_progress').length;

  const validateEvent = async (event, status) => {
    setBusyEvent(event.id);
    try {
      await matchApi.validateEvent(event.match_id, event.id, status);
      toast.success(status === 'validated' ? 'Evento validado y sumado a la planilla.' : 'Evento rechazado.');
      reload();
    } catch (err) {
      toast.error(err?.message || 'No pudimos actualizar el evento.');
    } finally {
      setBusyEvent(null);
    }
  };

  const headerActions =
    role === 'admin' ? (
      <>
        <LinkButton to="/app/admin" variant="primary" icon="settings">Administración</LinkButton>
        <LinkButton to="/app/matches/new" variant="secondary" icon="plus">Crear partido</LinkButton>
      </>
    ) : role === 'referee' ? (
      <>
        <LinkButton to="/app/qr" variant="primary" icon="qr">Validar QR</LinkButton>
        <LinkButton to="/app/matches?scope=referee" variant="secondary" icon="calendar">Mis partidos</LinkButton>
      </>
    ) : (
      <LinkButton to="/app/matches/new" variant="primary" icon="plus">Crear partido</LinkButton>
    );

  const headerCopy =
    role === 'admin'
      ? {
          eyebrow: 'Centro de administración',
          title: `Control total, ${user?.name?.split(' ')[0] || 'admin'}`,
          subtitle: 'Usuarios, roles, eventos y auditoría de toda la plataforma en una sola vista.',
        }
      : role === 'referee'
        ? {
            eyebrow: 'Cabina arbitral',
            title: `Planilla de ${user?.name?.split(' ')[0] || 'árbitro'}`,
            subtitle: 'Tus partidos asignados, la cola de eventos por validar y el historial de QR.',
          }
        : {
            eyebrow: 'Panel del jugador',
            title: `Hola, ${user?.name?.split(' ')[0] || 'jugador'}`,
            subtitle: 'Este es tu estado deportivo real: partidos, reputación y comunidad.',
          };

  return (
    <div className={`page dashboard dashboard--${role}`}>
      <PageHeader
        eyebrow={headerCopy.eyebrow}
        title={headerCopy.title}
        subtitle={headerCopy.subtitle}
        actions={headerActions}
      >
        <RoleBanner profile={profile} tone={tone} />
      </PageHeader>

      {role === 'player' ? (
        <PlayerDashboard
          user={user}
          stats={stats}
          summary={summary}
          upcoming={upcoming}
          recommended={recommended}
          pending={pending}
          recent={recent}
          clans={clans}
          tournaments={tournaments}
          winRate={winRate}
        />
      ) : role === 'referee' ? (
        <RefereeDashboard
          user={user}
          stats={stats}
          assigned={assigned}
          pendingEvents={pendingEvents}
          recentValidations={recentValidations}
          upcoming={upcoming}
          clans={clans}
          liveAssigned={liveAssigned}
          onValidate={validateEvent}
          busyEvent={busyEvent}
        />
      ) : (
        <AdminDashboard
          user={user}
          stats={stats}
          kpis={kpis}
          pendingEvents={pendingEvents}
          auditFeed={auditFeed}
          qrFeed={qrFeed}
          upcoming={upcoming}
          onValidate={validateEvent}
          busyEvent={busyEvent}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Jugador                                                                */
/* ---------------------------------------------------------------------- */

function PlayerDashboard({ user, stats, summary, upcoming, recommended, pending, recent, clans, tournaments, winRate }) {
  return (
    <>
      <section className="dashboard__stats">
        <StatTile icon="ball" label="Partidos jugados" value={stats.matches_played || 0} hint={`${stats.wins || 0} victorias · ${stats.draws || 0} empates`} />
        <StatTile icon="target" label="Goles" value={stats.goals || 0} hint={`${stats.assists || 0} asistencias`} tone="blue" />
        <StatTile icon="star" label="Rating promedio" value={formatRating(stats.avg_rating)} hint={`${stats.ratings_count || 0} evaluaciones recibidas`} tone="amber" />
        <StatTile icon="chart" label="Efectividad" value={`${winRate}%`} hint={`${stats.losses || 0} derrotas`} tone="violet" />
      </section>

      <section className="dashboard__quick">
        <QuickActionCard to="/app/matches" icon="ball" title="Buscar partido" text={`${recommended.length} partidos con cupo disponible`} />
        <QuickActionCard to="/app/players" icon="users" title="Explorar jugadores" text={`${summary.players || 0} jugadores activos`} tone="blue" />
        <QuickActionCard to="/app/tournaments" icon="trophy" title="Torneos" text={`${summary.tournaments || 0} torneos en la comunidad`} tone="amber" />
        <QuickActionCard to="/app/clans" icon="shield" title="Clanes" text={`${clans.length} clanes en tu perfil`} tone="violet" />
      </section>

      <div className="dashboard__grid">
        <div className="dashboard__main">
          <Card className="dashboard__section">
            <SectionHeader
              eyebrow="Próximamente"
              title="Tus próximos partidos"
              subtitle="Inscripciones abiertas y partidos donde ya estás dentro."
              action={<Link to="/app/matches" className="inline-link">Ver todos <Icon name="arrowRight" size={15} /></Link>}
            />
            {upcoming.length === 0 ? (
              <div className="dashboard-empty">
                <Icon name="calendar" size={26} />
                <p>No hay partidos programados. Crea uno o revisa los recomendados.</p>
              </div>
            ) : (
              <div className="match-list">
                {upcoming.map((match) => <MatchCard key={match.id} match={match} />)}
              </div>
            )}
          </Card>

          <Card className="dashboard__section">
            <SectionHeader
              eyebrow="Recomendados"
              title="Cupos disponibles cerca de ti"
              subtitle="Partidos programados que aún no tienen tu inscripción."
            />
            {recommended.length === 0 ? (
              <div className="dashboard-empty"><Icon name="search" size={26} /><p>Por ahora no hay partidos con cupo libre.</p></div>
            ) : (
              <div className="recommend-grid">
                {recommended.map((match) => {
                  const percent = Number(match.max_players) ? Math.round((Number(match.confirmed_count) / Number(match.max_players)) * 100) : 0;
                  return (
                    <Link to={`/app/matches/${match.id}`} className="recommend-card" key={match.id}>
                      <div className="recommend-card__top">
                        <Badge tone="blue">{statusLabel('scheduled')}</Badge>
                        <span>{relativeDate(match.match_date)}</span>
                      </div>
                      <h4>{match.title}</h4>
                      <p><Icon name="pin" size={14} /> {match.location}</p>
                      <p><Icon name="users" size={14} /> {match.confirmed_count}/{match.max_players} jugadores · {match.team_size} por equipo</p>
                      <ProgressBar value={Number(match.confirmed_count)} max={Number(match.max_players)} label="Cupo ocupado" />
                      <span className="recommend-card__cta">Ver partido <Icon name="arrowRight" size={14} /></span>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="dashboard__section">
            <SectionHeader
              eyebrow="Historial"
              title="Resultados recientes"
              subtitle="Los últimos partidos finalizados de la comunidad."
              action={<Link to="/app/matches?scope=past" className="inline-link">Historial <Icon name="arrowRight" size={15} /></Link>}
            />
            {recent.length === 0 ? (
              <div className="dashboard-empty"><Icon name="flag" size={26} /><p>Aún no hay resultados registrados.</p></div>
            ) : (
              <ul className="result-list">
                {recent.map((match) => (
                  <li key={match.id}>
                    <Link to={`/app/matches/${match.id}`} className="result-row">
                      <span className="result-row__date">
                        <strong>{formatDate(match.match_date, { withYear: false })}</strong>
                        <small>{formatTime(match.match_date)}</small>
                      </span>
                      <span className="result-row__teams">
                        <strong>{match.teams_label || match.title}</strong>
                        <small>{match.location}</small>
                      </span>
                      <span className="result-row__score">{match.home_score} : {match.away_score}</span>
                      <Icon name="chevronRight" size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="dashboard__side">
          {pending.length > 0 ? (
            <Card className="dashboard__section dashboard__pending">
              <SectionHeader eyebrow="Pendiente" title="Te falta evaluar" subtitle="Partidos finalizados donde aún no calificaste a todos." />
              <ul className="pending-list">
                {pending.map((match) => (
                  <li key={match.id}>
                    <Link to={`/app/matches/${match.id}#ratings`}>
                      <span>
                        <strong>{match.title}</strong>
                        <small>{formatDate(match.match_date)}</small>
                      </span>
                      <Badge tone="amber">{match.pending_count} por evaluar</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card className="dashboard__section">
            <SectionHeader eyebrow="Comunidad" title="Mis clanes" action={<Link to="/app/clans" className="inline-link">Explorar</Link>} />
            {clans.length === 0 ? (
              <div className="dashboard-empty dashboard-empty--small">
                <p>Todavía no perteneces a un clan.</p>
                <LinkButton to="/app/clans" size="sm" variant="secondary">Buscar clan</LinkButton>
              </div>
            ) : (
              <ul className="clan-mini-list">
                {clans.map((clan) => (
                  <li key={clan.id}>
                    <Link to={`/app/clans/${clan.id}`}>
                      <span className="clan-mini__tag" style={{ background: clan.color || 'var(--lime)' }}>{clan.tag}</span>
                      <span className="clan-mini__copy">
                        <strong>{clan.name}</strong>
                        <small>{clan.member_count} miembros · {clan.role === 'leader' ? 'Líder' : clan.role === 'officer' ? 'Oficial' : 'Miembro'}</small>
                      </span>
                      <Icon name="chevronRight" size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="dashboard__section">
            <SectionHeader eyebrow="Torneos" title="En competencia" action={<Link to="/app/tournaments" className="inline-link">Ver todos</Link>} />
            {tournaments.length === 0 ? (
              <div className="dashboard-empty dashboard-empty--small"><p>No hay torneos abiertos.</p></div>
            ) : (
              <ul className="tournament-mini-list">
                {tournaments.map((tournament) => (
                  <li key={tournament.id}>
                    <Link to={`/app/tournaments/${tournament.id}`}>
                      <span className="tournament-mini__icon"><Icon name="trophy" size={16} /></span>
                      <span>
                        <strong>{tournament.name}</strong>
                        <small>{tournament.team_count} equipos · {tournament.format === 'league' ? 'Liga' : 'Eliminación'}</small>
                      </span>
                      <Badge tone={statusTone(tournament.status)}>{statusLabel(tournament.status)}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <ProfileCard user={user} stats={stats} />
        </aside>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------------- */
/* Árbitro                                                                */
/* ---------------------------------------------------------------------- */

function RefereeDashboard({ user, stats, assigned, pendingEvents, recentValidations, upcoming, clans, liveAssigned, onValidate, busyEvent }) {
  const nextMatch = assigned.find((match) => match.status === 'in_progress') || assigned[0];

  return (
    <>
      <section className="dashboard__stats">
        <StatTile icon="whistle" label="Partidos asignados" value={assigned.length} hint={`${liveAssigned} en juego ahora`} tone="blue" />
        <StatTile icon="alert" label="Eventos por validar" value={pendingEvents.length} hint="Goles y tarjetas pendientes" tone="amber" />
        <StatTile icon="qr" label="QR validados" value={recentValidations.length} hint="Últimas validaciones registradas" tone="lime" />
        <StatTile icon="star" label="Rating como jugador" value={formatRating(stats.avg_rating)} hint={`${stats.ratings_count || 0} evaluaciones`} tone="violet" />
      </section>

      <section className="dashboard__quick">
        <QuickActionCard to="/app/qr" icon="qr" title="Validar asistencia" text="Escanea o ingresa el token del equipo" tone="blue" />
        <QuickActionCard to="/app/matches?scope=referee" icon="calendar" title="Mis partidos" text={`${assigned.length} designaciones activas`} />
        <QuickActionCard
          to={nextMatch ? `/app/matches/${nextMatch.id}` : '/app/matches?scope=referee'}
          icon="whistle"
          title="Abrir planilla"
          text={nextMatch ? nextMatch.title : 'Sin partido en curso'}
          tone="amber"
        />
        <QuickActionCard to="/app/tournaments" icon="trophy" title="Torneos" text="Calendario y fixtures oficiales" tone="violet" />
      </section>

      <div className="dashboard__grid">
        <div className="dashboard__main">
          <Card className="dashboard__section">
            <SectionHeader
              eyebrow="Designaciones"
              title="Tus partidos asignados"
              subtitle="Controla asistencia, eventos y cierre de planilla solo en estos partidos."
              action={<Link to="/app/matches?scope=referee" className="inline-link">Ver todos <Icon name="arrowRight" size={15} /></Link>}
            />
            {assigned.length === 0 ? (
              <div className="dashboard-empty">
                <Icon name="calendar" size={26} />
                <p>No tienes partidos asignados como árbitro. El administrador puede designarte desde el detalle del partido.</p>
              </div>
            ) : (
              <div className="match-list">
                {assigned.map((match) => <MatchCard key={match.id} match={match} />)}
              </div>
            )}
          </Card>

          <Card className="dashboard__section dashboard__pending">
            <SectionHeader
              eyebrow="Validación"
              title="Cola de eventos pendientes"
              subtitle="Solo tú (o un administrador) puede aprobar goles, autogoles y tarjetas."
              action={<Badge tone="amber">{pendingEvents.length} pendientes</Badge>}
            />
            <EventQueue
              events={pendingEvents}
              onValidate={onValidate}
              busyId={busyEvent}
              emptyText="No hay eventos esperando validación en tus partidos."
            />
          </Card>

          <Card className="dashboard__section">
            <SectionHeader
              eyebrow="Calendario"
              title="Próximos partidos de la comunidad"
              subtitle="Puedes inscribirte como jugador cuando no estés arbitrando."
            />
            {upcoming.length === 0 ? (
              <div className="dashboard-empty"><Icon name="calendar" size={26} /><p>No hay partidos programados.</p></div>
            ) : (
              <div className="match-list">
                {upcoming.slice(0, 4).map((match) => <MatchCard key={match.id} match={match} />)}
              </div>
            )}
          </Card>
        </div>

        <aside className="dashboard__side">
          <Card className="dashboard__section">
            <SectionHeader eyebrow="Trazabilidad" title="Validaciones QR recientes" subtitle="Cada escaneo queda auditado." />
            {recentValidations.length === 0 ? (
              <div className="dashboard-empty dashboard-empty--small"><p>Aún no has validado códigos QR.</p></div>
            ) : (
              <ul className="feed-list">
                {recentValidations.map((item) => {
                  const meta = QR_RESULT[item.result] || { label: item.result, tone: 'neutral' };
                  return (
                    <li key={item.id}>
                      <span className={`feed-list__dot feed-list__dot--${meta.tone}`} />
                      <span>
                        <strong>{item.team_name || 'Equipo'} · {item.match_title || 'Partido'}</strong>
                        <small>{formatDateTime(item.created_at)}</small>
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="dashboard__section">
            <SectionHeader eyebrow="Comunidad" title="Mis clanes" action={<Link to="/app/clans" className="inline-link">Explorar</Link>} />
            {clans.length === 0 ? (
              <div className="dashboard-empty dashboard-empty--small"><p>No perteneces a un clan.</p></div>
            ) : (
              <ul className="clan-mini-list">
                {clans.map((clan) => (
                  <li key={clan.id}>
                    <Link to={`/app/clans/${clan.id}`}>
                      <span className="clan-mini__tag" style={{ background: clan.color || 'var(--blue)' }}>{clan.tag}</span>
                      <span className="clan-mini__copy">
                        <strong>{clan.name}</strong>
                        <small>{clan.member_count} miembros</small>
                      </span>
                      <Icon name="chevronRight" size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <ProfileCard user={user} stats={stats} />
        </aside>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------------- */
/* Administrador                                                          */
/* ---------------------------------------------------------------------- */

function AdminDashboard({ user, stats, kpis, pendingEvents, auditFeed, qrFeed, upcoming, onValidate, busyEvent }) {
  const roleRows = [
    { label: 'Jugadores', value: kpis.players || 0, tone: 'lime' },
    { label: 'Árbitros', value: kpis.referees || 0, tone: 'blue' },
    { label: 'Administradores', value: kpis.admins || 0, tone: 'violet' },
  ];
  const totalUsers = Math.max(Number(kpis.users) || 0, 1);

  return (
    <>
      <section className="dashboard__stats">
        <StatTile icon="users" label="Usuarios" value={kpis.users || 0} hint={`${kpis.inactive_users || 0} cuentas inactivas`} tone="violet" />
        <StatTile icon="ball" label="Partidos" value={kpis.matches || 0} hint={`${kpis.live_matches || 0} en juego · ${kpis.finished_matches || 0} finalizados`} />
        <StatTile icon="alert" label="Eventos pendientes" value={kpis.pending_events || 0} hint="Requieren validación arbitral" tone="amber" />
        <StatTile icon="qr" label="QR activos" value={kpis.active_qr || 0} hint="Vigentes y sin usar" tone="blue" />
        <StatTile icon="trophy" label="Torneos" value={kpis.tournaments || 0} hint={`${kpis.clans || 0} clanes activos`} tone="amber" />
        <StatTile icon="star" label="Evaluaciones" value={kpis.ratings || 0} hint="Historial de reputación" />
        <StatTile icon="shield" label="Clanes" value={kpis.clans || 0} hint="Comunidades registradas" tone="violet" />
        <StatTile icon="target" label="Jugadores" value={kpis.players || 0} hint="Cuentas con rol jugador" tone="blue" />
      </section>

      <section className="dashboard__quick">
        <QuickActionCard to="/app/admin" icon="settings" title="Panel administrativo" text="Usuarios, roles y auditoría completa" tone="violet" />
        <QuickActionCard to="/app/admin?tab=audit" icon="list" title="Auditoría" text="Cada acción sensible registrada" tone="blue" />
        <QuickActionCard to="/app/admin?tab=users" icon="users" title="Gestionar usuarios" text="Activar cuentas y cambiar roles" />
        <QuickActionCard to="/app/qr" icon="qr" title="Validar QR" text="Supervisión de asistencia en cancha" tone="amber" />
      </section>

      <div className="dashboard__grid">
        <div className="dashboard__main">
          <Card className="dashboard__section dashboard__pending">
            <SectionHeader
              eyebrow="Operación en vivo"
              title="Cola global de eventos"
              subtitle="Como administrador puedes validar o rechazar cualquier evento pendiente."
              action={<Badge tone="amber">{pendingEvents.length} pendientes</Badge>}
            />
            <EventQueue
              events={pendingEvents}
              onValidate={onValidate}
              busyId={busyEvent}
              emptyText="No hay eventos pendientes en toda la plataforma."
            />
          </Card>

          <Card className="dashboard__section">
            <SectionHeader
              eyebrow="Auditoría"
              title="Últimas acciones sensibles"
              subtitle="Inicios de sesión, cambios de rol, validaciones y operaciones de partido."
              action={<Link to="/app/admin?tab=audit" className="inline-link">Ver auditoría <Icon name="arrowRight" size={15} /></Link>}
            />
            {auditFeed.length === 0 ? (
              <div className="dashboard-empty"><Icon name="list" size={26} /><p>Sin acciones registradas todavía.</p></div>
            ) : (
              <ul className="feed-list">
                {auditFeed.map((item) => (
                  <li key={item.id}>
                    <span className="feed-list__dot feed-list__dot--violet" />
                    <span>
                      <strong>{item.action}</strong>
                      <small>{item.user_name || 'Sistema'} · {item.entity_type || 'plataforma'}{item.entity_id ? ` #${item.entity_id}` : ''}</small>
                    </span>
                    <small className="feed-list__time">{timeAgo(item.created_at)}</small>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="dashboard__section">
            <SectionHeader
              eyebrow="Calendario"
              title="Próximos partidos"
              subtitle="Supervisa la operación deportiva de los próximos días."
              action={<Link to="/app/matches" className="inline-link">Ver todos <Icon name="arrowRight" size={15} /></Link>}
            />
            {upcoming.length === 0 ? (
              <div className="dashboard-empty"><Icon name="calendar" size={26} /><p>No hay partidos programados.</p></div>
            ) : (
              <div className="match-list">
                {upcoming.slice(0, 3).map((match) => <MatchCard key={match.id} match={match} />)}
              </div>
            )}
          </Card>
        </div>

        <aside className="dashboard__side">
          <Card className="dashboard__section">
            <SectionHeader eyebrow="Gobierno" title="Distribución de roles" subtitle="Composición actual de la plataforma." />
            <ul className="role-split">
              {roleRows.map((row) => {
                const percent = Math.round((Number(row.value) / totalUsers) * 100);
                return (
                  <li key={row.label}>
                    <div className="role-split__head">
                      <span>{row.label}</span>
                      <strong>{row.value}</strong>
                    </div>
                    <ProgressBar value={row.value} max={totalUsers} tone={row.tone} />
                    <small>{percent}% de las cuentas</small>
                  </li>
                );
              })}
            </ul>
            <LinkButton to="/app/admin?tab=users" variant="secondary" size="sm" icon="users">Gestionar usuarios</LinkButton>
          </Card>

          <Card className="dashboard__section">
            <SectionHeader eyebrow="Trazabilidad" title="Últimos QR" subtitle="Validaciones recientes en cancha." />
            {qrFeed.length === 0 ? (
              <div className="dashboard-empty dashboard-empty--small"><p>Sin validaciones QR registradas.</p></div>
            ) : (
              <ul className="feed-list">
                {qrFeed.map((item) => {
                  const meta = QR_RESULT[item.result] || { label: item.result, tone: 'neutral' };
                  return (
                    <li key={item.id}>
                      <span className={`feed-list__dot feed-list__dot--${meta.tone}`} />
                      <span>
                        <strong>{item.team_name || 'Equipo'} · {item.title || 'Partido'}</strong>
                        <small>{item.validated_by_name} · {timeAgo(item.created_at)}</small>
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="dashboard__section dashboard__profile-card">
            <div className="dashboard__profile-head">
              <span className="avatar avatar--lg" style={{ '--avatar-color': user?.profile?.avatar_color || 'var(--violet)' }}>
                <span>{(user?.name || 'A').split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
              </span>
              <div>
                <strong>{user?.name}</strong>
                <small>{roleLabel(user?.role)} · {user?.email}</small>
              </div>
            </div>
            <div className="dashboard__profile-rating">
              <Badge tone="violet">Acceso total</Badge>
              <span>{stats.matches_played || 0} partidos como jugador</span>
            </div>
            <LinkButton to="/app/admin" variant="secondary" size="sm" icon="settings">Abrir administración</LinkButton>
          </Card>
        </aside>
      </div>
    </>
  );
}
