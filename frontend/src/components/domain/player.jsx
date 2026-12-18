import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Badge, EmptyState, Icon, Stars } from '../ui';
import {
  formatRating,
  positionLabel,
  parseDate,
  formatDate,
} from '../../utils/format';

export function PlayerCard({ player, stats, compact = false }) {
  const matches = player?.matches_played ?? stats?.matches_played ?? 0;
  const goals = player?.goals ?? stats?.goals ?? 0;
  const assists = player?.assists ?? stats?.assists ?? 0;
  const rating = player?.avg_rating ?? stats?.avg_rating ?? 0;

  return (
    <Link to={`/app/players/${player.id}`} className={`player-card ${compact ? 'player-card--compact' : ''}`}>
      <div className="player-card__head">
        <Avatar name={player.name} color={player.avatar_color} size={compact ? 'md' : 'lg'} />
        <div className="player-card__identity">
          <strong>{player.nickname ? `${player.nickname} · ${player.name}` : player.name}</strong>
          <span>{positionLabel(player.position)}{player.secondary_position ? ` / ${positionLabel(player.secondary_position)}` : ''}</span>
          {player.city ? <small><Icon name="pin" size={12} /> {player.city}</small> : null}
        </div>
        <div className="player-card__rating">
          <Icon name="star" size={14} />
          <span>{formatRating(rating)}</span>
        </div>
      </div>

      {!compact ? (
        <div className="player-card__stats">
          <span><strong>{matches}</strong><small>PJ</small></span>
          <span><strong>{goals}</strong><small>Goles</small></span>
          <span><strong>{assists}</strong><small>Asist.</small></span>
        </div>
      ) : null}

      {player.ratings_count ? (
        <div className="player-card__footer">
          <Stars value={Number(rating)} size={12} />
          <span>{player.ratings_count} evaluaciones</span>
          {player.looking_for_team ? <Badge tone="amber">Busca equipo</Badge> : null}
        </div>
      ) : (
        <div className="player-card__footer player-card__footer--muted">
          <span>{player.looking_for_team ? 'Busca equipo' : 'Sin evaluaciones todavía'}</span>
        </div>
      )}
    </Link>
  );
}

export function RatingChart({ history = [], height = 220 }) {
  const gradientId = useId().replace(/:/g, '');
  const points = (history || [])
    .filter((row) => Number(row.avg_score) > 0)
    .map((row) => ({ ...row, score: Number(row.avg_score), date: parseDate(row.match_date) }))
    .filter((row) => row.date);

  if (points.length < 2) {
    return (
      <EmptyState
        icon="chart"
        title="Evolución en construcción"
        text="Necesitas al menos dos partidos evaluados para dibujar la curva de rendimiento."
        className="empty-state--inline"
      />
    );
  }

  const width = 680;
  const padding = { top: 18, right: 18, bottom: 30, left: 34 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const min = Math.max(1, Math.min(...points.map((p) => p.score)) - 0.35);
  const max = Math.min(5, Math.max(...points.map((p) => p.score)) + 0.35);
  const span = max - min || 1;

  const x = (index) => padding.left + (points.length === 1 ? innerWidth / 2 : (index / (points.length - 1)) * innerWidth);
  const y = (score) => padding.top + innerHeight - ((score - min) / span) * innerHeight;
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(point.score).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${(padding.top + innerHeight).toFixed(1)} L${x(0).toFixed(1)},${(padding.top + innerHeight).toFixed(1)} Z`;

  const gridLines = [1, 2, 3, 4, 5].map((value) => ({ value, y: y(value) })).filter((item) => item.y >= padding.top - 1 && item.y <= padding.top + innerHeight + 1);

  return (
    <div className="rating-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Evolución del promedio de calificaciones">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--lime)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--lime)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {gridLines.map((line2) => (
          <g key={line2.value}>
            <line x1={padding.left} y1={line2.y} x2={width - padding.right} y2={line2.y} className="rating-chart__grid" />
            <text x={padding.left - 10} y={line2.y + 4} className="rating-chart__axis" textAnchor="end">{line2.value}</text>
          </g>
        ))}

        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} className="rating-chart__line" />

        {points.map((point, index) => (
          <g key={`${point.match_id}-${index}`}>
            <circle cx={x(index)} cy={y(point.score)} r="4.5" className="rating-chart__dot">
              <title>{`${point.match_title || 'Partido'} · ${formatDate(point.match_date)} · ${point.score.toFixed(2)}`}</title>
            </circle>
            {(index === 0 || index === points.length - 1) && (
              <text x={x(index)} y={height - 10} className="rating-chart__axis" textAnchor={index === 0 ? 'start' : 'end'}>
                {formatDate(point.match_date)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function StatComparison({ rows = [], playerA, playerB }) {
  return (
    <div className="stat-compare">
      {rows.map((row) => {
        const a = Number(row.a) || 0;
        const b = Number(row.b) || 0;
        const total = a + b || 1;
        return (
          <div className="stat-compare__row" key={row.label}>
            <span className="stat-compare__value">{row.format ? row.format(a) : a}</span>
            <div className="stat-compare__middle">
              <span>{row.label}</span>
              <div className="stat-compare__bar">
                <span style={{ width: `${(a / total) * 100}%` }} className="stat-compare__bar-a" />
                <span style={{ width: `${(b / total) * 100}%` }} className="stat-compare__bar-b" />
              </div>
            </div>
            <span className="stat-compare__value">{row.format ? row.format(b) : b}</span>
          </div>
        );
      })}
      <div className="stat-compare__legend">
        <span><Badge tone="lime">{playerA?.name}</Badge></span>
        <span><Badge tone="blue">{playerB?.name}</Badge></span>
      </div>
    </div>
  );
}
