import { Link, useParams } from 'react-router-dom';
import { playerApi } from '../api';
import { useApi, useDocumentTitle } from '../hooks/useApi';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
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
import { RatingChart } from '../components/domain';
import {
  formatDate,
  formatDateTime,
  formatRating,
  formatTime,
  playerResult,
  positionLabel,
  resultLabel,
  roleLabel,
  timeAgo,
} from '../utils/format';

const FOOT_LABEL = { derecha: 'Derecha', izquierda: 'Izquierda', ambidiestro: 'Ambidiestro' };
const SKILL_LABEL = { principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado', competitivo: 'Competitivo' };

export function PlayerProfile() {
  const { id } = useParams();
  const { data, loading, error, reload } = useApi(() => playerApi.get(id), [id]);

  const player = data?.player;
  const stats = data?.stats || {};
  const history = data?.rating_history || [];
  const recent = data?.recent_matches || [];
  const ratings = data?.ratings || [];
  const clans = data?.clans || [];

  useDocumentTitle(player?.name || 'Jugador');

  if (loading) return <LoadingState label="Cargando perfil del jugador…" />;
  if (error) return <ErrorState error={error} onRetry={reload} title="No pudimos cargar el perfil" />;
  if (!player) {
    return (
      <EmptyState
        icon="user"
        title="Jugador no encontrado"
        action={<LinkButton to="/app/players" variant="secondary">Volver a jugadores</LinkButton>}
      />
    );
  }

  const winRate = Number(stats.win_rate || 0);
  const totalResults = Number(stats.wins || 0) + Number(stats.draws || 0) + Number(stats.losses || 0);

  return (
    <div className="page player-profile">
      <PageHeader
        eyebrow="Perfil deportivo"
        title={player.name}
        subtitle={(
          <>
            {player.role ? <Badge tone={player.role === 'admin' ? 'violet' : player.role === 'referee' ? 'amber' : 'lime'}>{roleLabel(player.role)}</Badge> : null}
            {player.looking_for_team ? <Badge tone="amber" dot>Busca equipo</Badge> : null}
            <span>{positionLabel(player.position)}{player.secondary_position ? ` / ${positionLabel(player.secondary_position)}` : ''} · {player.city || 'Ciudad sin definir'} · Desde {formatDate(player.created_at)}</span>
          </>
        )}
        actions={(
          <div className="page-header__actions-row">
            <LinkButton to="/app/players" variant="ghost" icon="arrowLeft">Volver</LinkButton>
            <LinkButton to={`/app/compare?a=${player.id}`} variant="secondary" icon="swap">Comparar</LinkButton>
            {data.is_me ? <LinkButton to="/app/profile" variant="primary" icon="edit">Editar mi perfil</LinkButton> : null}
          </div>
        )}
      />

      <Card className="profile-hero">
        <div className="profile-hero__identity">
          <Avatar name={player.name} color={player.avatar_color} size="xl" />
          <div>
            <h2>{player.nickname ? `${player.nickname} · ${player.name}` : player.name}</h2>
            <p>
              <Icon name="pin" size={14} /> {player.city || 'Sin ciudad'}
              <span className="profile-hero__dot" />
              {positionLabel(player.position)}
              {player.secondary_position ? <>{' '}<span className="profile-hero__dot" /> {positionLabel(player.secondary_position)}</> : null}
              {player.dominant_foot ? <> <span className="profile-hero__dot" /> Pie {FOOT_LABEL[player.dominant_foot]?.toLowerCase() || player.dominant_foot}</> : null}
            </p>
            {player.availability ? <p className="profile-hero__bio"><Icon name="clock" size={14} /> {player.availability}</p> : null}
            {player.bio ? <p className="profile-hero__bio">{player.bio}</p> : <p className="muted">Este jugador todavía no escribió una biografía deportiva.</p>}
          </div>
        </div>

        <div className="profile-hero__rating">
          <span className="eyebrow">Promedio de reputación</span>
          <strong>{formatRating(stats.avg_rating)}</strong>
          <Stars value={Number(stats.avg_rating) || 0} size={18} />
          <small>{stats.ratings_count || 0} evaluaciones recibidas</small>
        </div>
      </Card>

      <section className="mini-stats">
        <StatTile icon="ball" label="Partidos jugados" value={stats.matches_played || 0} hint={`${stats.wins || 0} victorias · ${stats.draws || 0} empates`} />
        <StatTile icon="target" label="Goles" value={stats.goals || 0} hint={`${Number(stats.goals_per_match || 0).toFixed(2)} por partido`} tone="blue" />
        <StatTile icon="spark" label="Asistencias" value={stats.assists || 0} hint={`${Number(stats.contributions_per_match || 0).toFixed(2)} contribuciones por partido`} tone="violet" />
        <StatTile icon="chart" label="Efectividad" value={`${winRate}%`} hint={`${stats.losses || 0} derrotas en ${totalResults} partidos con equipo`} tone="amber" />
      </section>

      <div className="profile-grid">
        <div className="profile-grid__main">
          <Card>
            <SectionHeader
              eyebrow="Evolución"
              title="Curva de rendimiento"
              subtitle="Promedio recibido por partido. Solo aparecen partidos con evaluaciones."
            />
            <RatingChart history={history} />
          </Card>

          <Card>
            <SectionHeader
              eyebrow="Historial"
              title="Últimos partidos finalizados"
              subtitle="Resultados reales del jugador con su equipo."
              action={data.is_me ? <Link to="/app/matches?scope=mine" className="inline-link">Mis partidos <Icon name="arrowRight" size={15} /></Link> : null}
            />
            {recent.length === 0 ? (
              <EmptyState icon="ball" title="Sin partidos finalizados" text="Cuando participe en un partido finalizado aparecerá aquí." className="empty-state--inline" />
            ) : (
              <ul className="history-list">
                {recent.map((match) => {
                  const result = playerResult(match, match.my_slot);
                  return (
                    <li key={match.id}>
                      <Link to={`/app/matches/${match.id}`} className="history-row">
                        <span className="history-row__date">
                          <strong>{formatDate(match.match_date, { withYear: false })}</strong>
                          <small>{formatTime(match.match_date)}</small>
                        </span>
                        <span className="history-row__main">
                          <strong>{match.title}</strong>
                          <small>{match.teams_label || 'Equipos por definir'}{match.my_team_name ? ` · ${match.my_team_name}` : ''}</small>
                        </span>
                        <span className="history-row__score">{match.home_score} : {match.away_score}</span>
                        <Badge tone={result === 'win' ? 'lime' : result === 'draw' ? 'blue' : result === 'loss' ? 'red' : 'neutral'}>
                          {resultLabel(result)}
                        </Badge>
                        <Icon name="chevronRight" size={16} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <SectionHeader
              eyebrow="Reputación"
              title="Evaluaciones recibidas"
              subtitle="Comentarios de compañeros después de partidos finalizados."
            />
            {ratings.length === 0 ? (
              <EmptyState icon="star" title="Sin evaluaciones" text="Todavía no ha recibido calificaciones de sus compañeros." className="empty-state--inline" />
            ) : (
              <ul className="review-list">
                {ratings.map((rating, index) => (
                  <li key={`${rating.match_id}-${rating.rater_id}-${index}`} className="review">
                    <div className="review__head">
                      <Avatar name={rating.rater_name} size="xs" />
                      <div>
                        <strong>{rating.rater_name}</strong>
                        <small title={formatDateTime(rating.created_at)}>{timeAgo(rating.created_at)}</small>
                      </div>
                      <Stars value={Number(rating.score)} size={13} />
                    </div>
                    <p>{rating.comment || 'Evaluación sin comentario.'}</p>
                    <Link to={`/app/matches/${rating.match_id}`} className="review__match">
                      <Icon name="ball" size={13} /> {rating.match_title} · {formatDate(rating.match_date)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="profile-grid__side">
          <Card>
            <SectionHeader eyebrow="Ficha" title="Datos deportivos" />
            <dl className="fact-list">
              <div><dt>Apodo</dt><dd>{player.nickname || 'Sin definir'}</dd></div>
              <div><dt>Posición</dt><dd>{positionLabel(player.position)}</dd></div>
              <div><dt>Posición secundaria</dt><dd>{player.secondary_position ? positionLabel(player.secondary_position) : 'Sin definir'}</dd></div>
              <div><dt>Nivel de juego</dt><dd>{SKILL_LABEL[player.skill_level] || 'Intermedio'}</dd></div>
              <div><dt>Dorsal preferido</dt><dd>{player.preferred_number ? `#${player.preferred_number}` : 'Sin definir'}</dd></div>
              <div><dt>Pie dominante</dt><dd>{player.dominant_foot ? FOOT_LABEL[player.dominant_foot] || player.dominant_foot : 'Sin definir'}</dd></div>
              <div><dt>Altura</dt><dd>{player.height_cm ? `${player.height_cm} cm` : 'Sin definir'}</dd></div>
              <div><dt>Peso</dt><dd>{player.weight_kg ? `${Number(player.weight_kg).toFixed(1)} kg` : 'Sin definir'}</dd></div>
              <div><dt>Nacimiento</dt><dd>{player.birthdate ? formatDate(player.birthdate) : 'Sin definir'}</dd></div>
              <div><dt>Disponibilidad</dt><dd>{player.availability || 'Sin definir'}</dd></div>
              <div><dt>Tarjetas</dt><dd>{stats.yellow_cards || 0} amarillas · {stats.red_cards || 0} rojas</dd></div>
            </dl>
          </Card>

          <Card>
            <SectionHeader eyebrow="Rendimiento" title="Distribución de resultados" />
            {totalResults === 0 ? (
              <p className="muted">Aún no hay resultados con equipos formados.</p>
            ) : (
              <div className="result-breakdown">
                <ProgressBar value={Number(stats.wins || 0)} max={totalResults} label={`Victorias · ${stats.wins || 0}`} />
                <ProgressBar value={Number(stats.draws || 0)} max={totalResults} label={`Empates · ${stats.draws || 0}`} tone="blue" />
                <ProgressBar value={Number(stats.losses || 0)} max={totalResults} label={`Derrotas · ${stats.losses || 0}`} tone="red" />
              </div>
            )}
          </Card>

          <Card>
            <SectionHeader eyebrow="Comunidad" title="Clanes" />
            {clans.length === 0 ? (
              <p className="muted">No pertenece a ningún clan activo.</p>
            ) : (
              <ul className="clan-mini-list">
                {clans.map((clan) => (
                  <li key={clan.id}>
                    <Link to={`/app/clans/${clan.id}`}>
                      <span className="clan-mini__tag" style={{ background: clan.color || 'var(--lime)' }}>{clan.tag}</span>
                      <span className="clan-mini__copy">
                        <strong>{clan.name}</strong>
                        <small>{clan.role === 'leader' ? 'Líder' : clan.role === 'officer' ? 'Oficial' : 'Miembro'}</small>
                      </span>
                      <Icon name="chevronRight" size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {data.is_me ? (
            <Card className="profile-side-cta">
              <Icon name="qr" size={22} />
              <h3>¿Llegaste a la cancha?</h3>
              <p>Valida tu asistencia con el QR del equipo o confírmala desde el detalle del partido.</p>
              <div className="profile-side-cta__actions">
                <LinkButton to="/app/qr" size="sm" variant="secondary" icon="qr">Validar QR</LinkButton>
                <LinkButton to="/app/matches?scope=mine" size="sm" variant="ghost" icon="ball">Mis partidos</LinkButton>
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
