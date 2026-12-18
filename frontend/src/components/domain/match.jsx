import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { matchApi } from '../../api';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  LoadingState,
  Select,
  Stars,
} from '../ui';
import { cn } from '../../utils/ui';
import {
  EVENT_TYPES,
  formatDate,
  formatDateTime,
  formatRating,
  formatTime,
  positionLabel,
  statusLabel,
  statusTone,
} from '../../utils/format';

const EVENT_META = {
  goal: { label: 'Gol', icon: 'ball', tone: 'lime' },
  own_goal: { label: 'Autogol', icon: 'ball', tone: 'red' },
  yellow_card: { label: 'Tarjeta amarilla', card: 'yellow' },
  red_card: { label: 'Tarjeta roja', card: 'red' },
};

export function MatchCard({ match }) {
  const confirmed = Number(match.confirmed_count) || 0;
  const capacity = Number(match.max_players) || 0;
  const percent = capacity ? Math.min(100, Math.round((confirmed / capacity) * 100)) : 0;
  const finished = match.status === 'finished';
  const hasScore = match.home_score !== null && match.away_score !== null;

  return (
    <Link to={`/app/matches/${match.id}`} className="match-card">
      <div className="match-card__top">
        <div className="match-card__heading">
          <span className="match-card__date">
            <Icon name="calendar" size={14} />
            {formatDate(match.match_date)} · {formatTime(match.match_date)}
          </span>
          <h3>{match.title}</h3>
        </div>
        <Badge tone={statusTone(match.status)} dot>{statusLabel(match.status)}</Badge>
      </div>

      <div className="match-card__meta">
        <span><Icon name="pin" size={14} /> {match.location}</span>
        <span><Icon name="users" size={14} /> {confirmed}/{capacity} jugadores</span>
        {match.teams_count > 0 ? <span><Icon name="shield" size={14} /> {match.teams_count} equipos</span> : null}
      </div>

      {finished && hasScore ? (
        <div className="match-card__score">
          <span>{match.home_score}</span>
          <small>marcador final</small>
          <span>{match.away_score}</span>
        </div>
      ) : (
        <div className="match-card__capacity">
          <div className="match-card__capacity-meta">
            <span>{confirmed >= capacity ? 'Cupo completo' : `${capacity - confirmed} cupos disponibles`}</span>
            <span>{percent}%</span>
          </div>
          <div className="progress__track">
            <div className={cn('progress__fill', confirmed >= capacity ? 'progress__fill--amber' : 'progress__fill--lime')} style={{ width: `${percent}%` }} />
          </div>
        </div>
      )}

      <div className="match-card__footer">
        <span className="match-card__organizer">Organiza <strong>{match.organizer_name}</strong></span>
        {match.my_status ? (
          <Badge tone={match.my_status === 'confirmed' ? 'lime' : 'amber'}>
            {match.my_status === 'confirmed' ? 'Estoy dentro' : 'Lista de espera'}
          </Badge>
        ) : match.tournament_name ? (
          <Badge tone="violet">{match.tournament_name}</Badge>
        ) : null}
        <Icon name="chevronRight" size={17} className="match-card__arrow" />
      </div>
    </Link>
  );
}

export function ScoreBoard({ match, teams = [] }) {
  const home = teams.find((team) => Number(team.slot) === 1);
  const away = teams.find((team) => Number(team.slot) === 2);
  const finished = match.status === 'finished';
  const live = match.status === 'in_progress';
  const hasScore = match.home_score !== null && match.away_score !== null;

  return (
    <div className={cn('scoreboard', live && 'scoreboard--live', finished && 'scoreboard--finished')}>
      <div className="scoreboard__team">
        <span className="scoreboard__swatch" style={{ background: home?.color || 'var(--lime)' }} />
        <strong>{home?.name || 'Equipo local'}</strong>
        <small>{home ? `${home.members?.length || 0} jugadores` : 'Por definir'}</small>
      </div>

      <div className="scoreboard__center">
        {hasScore ? (
          <div className="scoreboard__digits">
            <span>{match.home_score}</span>
            <small>:</small>
            <span>{match.away_score}</span>
          </div>
        ) : (
          <div className="scoreboard__vs">
            <span>VS</span>
            <small>{formatDate(match.match_date)}</small>
          </div>
        )}
        <Badge tone={statusTone(match.status)} dot>{statusLabel(match.status)}</Badge>
        {live ? <span className="scoreboard__live">EN JUEGO</span> : null}
      </div>

      <div className="scoreboard__team scoreboard__team--away">
        <span className="scoreboard__swatch" style={{ background: away?.color || 'var(--blue)' }} />
        <strong>{away?.name || 'Equipo visitante'}</strong>
        <small>{away ? `${away.members?.length || 0} jugadores` : 'Por definir'}</small>
      </div>
    </div>
  );
}

export function TeamPanel({ teams = [], emptyText = 'Aún no se han formado los equipos de este partido.' }) {
  if (!teams.length) {
    return (
      <EmptyState
        icon="users"
        title="Sin equipos formados"
        text={emptyText}
        className="empty-state--inline"
      />
    );
  }

  return (
    <div className="team-grid">
      {teams.map((team) => (
        <div className="team-card" key={team.id} style={{ '--team-color': team.color || 'var(--lime)' }}>
          <div className="team-card__head">
            <span className="team-card__swatch" />
            <div>
              <strong>{team.name}</strong>
              <small>{team.members.length} jugadores · {formatRating(team.average)} prom.</small>
            </div>
            <Badge tone="neutral">Equipo {team.slot}</Badge>
          </div>

          <ul className="team-card__members">
            {team.members.map((member) => (
              <li key={member.id}>
                <Avatar name={member.name} color={member.avatar_color} size="xs" />
                <span className="team-card__member-name">
                  <Link to={`/app/players/${member.id}`}>{member.name}</Link>
                  <small>{positionLabel(member.position)}</small>
                </span>
                <span className="team-card__member-rating">
                  <Icon name="star" size={12} /> {formatRating(member.avg_rating)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function EventTimeline({ events = [], permissions = {}, myId, onValidate, onDelete, busyId = null }) {
  if (!events.length) {
    return (
      <EmptyState
        icon="whistle"
        title="Sin eventos registrados"
        text="Cuando el partido esté en juego, el organizador o árbitro podrá registrar goles y tarjetas."
        className="empty-state--inline"
      />
    );
  }

  return (
    <ol className="timeline">
      {events.map((event) => {
        const meta = EVENT_META[event.type] || { label: event.type, icon: 'flag' };
        const canDelete = event.status === 'pending'
          && (permissions.can_manage || Number(event.created_by) === Number(myId));
        const canReview = event.status === 'pending' && permissions.can_validate;
        return (
          <li className={cn('timeline__item', `timeline__item--${event.type}`)} key={event.id}>
            <span className="timeline__minute">{event.minute}&apos;</span>
            <span className="timeline__marker">
              {meta.card ? <span className={`card-dot card-dot--${meta.card}`} /> : <Icon name={meta.icon} size={17} />}
            </span>

            <div className="timeline__body">
              <div className="timeline__title">
                <strong>{event.player_name}</strong>
                <span>{meta.label}</span>
                {event.team_name ? <Badge tone="neutral">{event.team_name}</Badge> : null}
              </div>
              {event.assist_name ? <small className="timeline__note">Asistencia: {event.assist_name}</small> : null}
              {event.notes ? <small className="timeline__note">{event.notes}</small> : null}
              <div className="timeline__meta">
                <Badge tone={statusTone(event.status)}>{statusLabel(event.status)}</Badge>
                <span>Creado por {event.created_by_name || 'organizador'}</span>
                {event.validated_by_name ? <span>Validado por {event.validated_by_name}</span> : null}
              </div>
            </div>

            {(canReview || canDelete) ? (
              <div className="timeline__actions">
                {canReview ? (
                  <>
                    <Button size="xs" variant="lime" loading={busyId === `v-${event.id}`} onClick={() => onValidate?.(event.id, 'validated')}>
                      Validar
                    </Button>
                    <Button size="xs" variant="ghost" loading={busyId === `r-${event.id}`} onClick={() => onValidate?.(event.id, 'rejected')}>
                      Rechazar
                    </Button>
                  </>
                ) : null}
                {canDelete ? (
                  <Button size="xs" variant="danger" icon="trash" loading={busyId === `d-${event.id}`} onClick={() => onDelete?.(event.id)}>
                    Quitar
                  </Button>
                ) : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export function StandingsTable({ standings = [] }) {
  if (!standings.length) {
    return <EmptyState icon="trophy" title="Tabla vacía" text="La tabla se llena cuando el torneo tiene equipos y partidos." className="empty-state--inline" />;
  }
  return (
    <div className="table-wrap">
      <table className="data-table standings-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Equipo</th>
            <th title="Partidos jugados">PJ</th>
            <th title="Ganados">G</th>
            <th title="Empatados">E</th>
            <th title="Perdidos">P</th>
            <th title="Goles a favor">GF</th>
            <th title="Goles en contra">GC</th>
            <th title="Diferencia de goles">DG</th>
            <th title="Puntos">Pts</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((row, index) => (
            <tr key={row.team_id} className={index === 0 ? 'standings-table__leader' : ''}>
              <td><span className={cn('position-pill', index === 0 && 'position-pill--gold')}>{index + 1}</span></td>
              <td>
                <span className="standings-table__team">
                  <span className="standings-table__swatch" style={{ background: row.color || 'var(--lime)' }} />
                  <strong>{row.name}</strong>
                </span>
              </td>
              <td>{row.played}</td>
              <td>{row.wins}</td>
              <td>{row.draws}</td>
              <td>{row.losses}</td>
              <td>{row.goals_for}</td>
              <td>{row.goals_against}</td>
              <td className={row.goal_difference > 0 ? 'text-lime' : row.goal_difference < 0 ? 'text-red' : ''}>
                {row.goal_difference > 0 ? '+' : ''}{row.goal_difference}
              </td>
              <td><strong>{row.points}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FixtureList({ fixtures = [], format = 'league' }) {
  const rounds = useMemo(() => {
    const map = new Map();
    [...fixtures]
      .sort((a, b) => a.round_no - b.round_no || a.slot_no - b.slot_no)
      .forEach((fixture) => {
        if (!map.has(fixture.round_no)) map.set(fixture.round_no, []);
        map.get(fixture.round_no).push(fixture);
      });
    return Array.from(map.entries());
  }, [fixtures]);

  if (!fixtures.length) {
    return <EmptyState icon="list" title="Fixture pendiente" text="Agrega al menos dos equipos y genera el fixture del torneo." className="empty-state--inline" />;
  }

  return (
    <div className="fixture-list">
      {rounds.map(([round, items]) => (
        <section className="fixture-round" key={round}>
          <div className="fixture-round__head">
            <span>{format === 'league' ? `Fecha ${round}` : `Ronda ${round}`}</span>
            <small>{items.length} partido{items.length === 1 ? '' : 's'}</small>
          </div>
          <div className="fixture-round__matches">
            {items.map((fixture) => (
              <div className={cn('fixture', fixture.status === 'finished' && 'fixture--finished')} key={fixture.id}>
                <div className="fixture__side fixture__side--home">
                  <span className="fixture__swatch" style={{ background: fixture.home_color || 'var(--line)' }} />
                  <strong>{fixture.home_name || 'Por definir'}</strong>
                </div>
                <div className="fixture__score">
                  {fixture.home_score !== null && fixture.away_score !== null ? (
                    <strong>{fixture.home_score} : {fixture.away_score}</strong>
                  ) : (
                    <span>vs</span>
                  )}
                  <small>{fixture.match_date ? formatDateTime(fixture.match_date) : 'Por programar'}</small>
                </div>
                <div className="fixture__side fixture__side--away">
                  <strong>{fixture.away_name || 'Por definir'}</strong>
                  <span className="fixture__swatch" style={{ background: fixture.away_color || 'var(--line)' }} />
                </div>
                <div className="fixture__footer">
                  <Badge tone={statusTone(fixture.match_status || fixture.status)}>
                    {statusLabel(fixture.match_status || fixture.status)}
                  </Badge>
                  {fixture.match_id ? (
                    <Link to={`/app/matches/${fixture.match_id}`} className="inline-link">
                      Ver partido <Icon name="arrowRight" size={14} />
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function BracketView({ bracket = {}, format = 'knockout' }) {
  const rounds = Object.keys(bracket)
    .map(Number)
    .sort((a, b) => a - b)
    .map((round) => [round, bracket[round] || bracket[String(round)] || []]);

  if (!rounds.length) {
    return <EmptyState icon="trophy" title="Cuadro sin generar" text="El bracket aparece cuando generas el fixture." className="empty-state--inline" />;
  }

  return (
    <div className="bracket-scroll">
      <div className="bracket">
        {rounds.map(([round, matches]) => (
          <div className="bracket__round" key={round}>
            <div className="bracket__round-title">
              <span>{format === 'knockout' ? (rounds.length === round ? 'Final' : round === rounds.length - 1 ? 'Semifinal' : `Ronda ${round}`) : `Ronda ${round}`}</span>
              <small>{matches.length} cruces</small>
            </div>
            <div className="bracket__matches">
              {matches.map((match) => (
                <div className={cn('bracket__match', match.status === 'finished' && 'bracket__match--finished')} key={match.id}>
                  <div className={cn('bracket__team', match.winner_team_id === match.home_team_id && 'bracket__team--winner')}>
                    <span className="bracket__swatch" style={{ background: match.home_color || 'var(--line)' }} />
                    <span>{match.home_name || 'Por definir'}</span>
                    <strong>{match.home_score ?? '—'}</strong>
                  </div>
                  <div className={cn('bracket__team', match.winner_team_id === match.away_team_id && 'bracket__team--winner')}>
                    <span className="bracket__swatch" style={{ background: match.away_color || 'var(--line)' }} />
                    <span>{match.away_name || 'Por definir'}</span>
                    <strong>{match.away_score ?? '—'}</strong>
                  </div>
                  {match.match_id ? (
                    <Link to={`/app/matches/${match.match_id}`} className="bracket__link">
                      Abrir partido <Icon name="arrowRight" size={13} />
                    </Link>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BalancePreview({ matchId, onApplied }) {
  const toast = useToast();
  const [teamCount, setTeamCount] = useState(2);
  const [strategy, setStrategy] = useState('balanced');
  const [applying, setApplying] = useState(false);
  const { data, loading, error, reload } = useApi(
    () => matchApi.balancePreview(matchId, { team_count: teamCount, strategy }),
    [matchId, teamCount, strategy],
  );

  const apply = async () => {
    setApplying(true);
    try {
      const result = await matchApi.balanceApply(matchId, { team_count: Number(teamCount), strategy });
      toast.success(result.message || 'Equipos creados correctamente.');
      onApplied?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="balance">
      <div className="balance__controls">
        <Select label="Cantidad de equipos" value={teamCount} onChange={(event) => setTeamCount(Number(event.target.value))}>
          <option value={2}>2 equipos</option>
          <option value={3}>3 equipos</option>
          <option value={4}>4 equipos</option>
        </Select>
        <Select label="Estrategia" value={strategy} onChange={(event) => setStrategy(event.target.value)}>
          <option value="balanced">Balanceado por rendimiento</option>
          <option value="random">Aleatorio reproducible</option>
        </Select>
        <Button variant="secondary" icon="refresh" onClick={reload} disabled={loading}>Recalcular</Button>
      </div>

      {loading ? <LoadingState compact label="Calculando equipos…" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} title="No pudimos calcular el balanceo" /> : null}

      {data ? (
        <>
          <div className="balance__summary">
            <div>
              <span className="eyebrow">Método aplicado</span>
              <strong>
                {data.method === 'balanced' ? 'Balanceado' : data.method === 'random' ? 'Aleatorio' : 'Respaldo automático'}
              </strong>
            </div>
            <div>
              <span className="eyebrow">Diferencia de promedio</span>
              <strong>{Number(data.spread).toFixed(2)}</strong>
            </div>
            <div>
              <span className="eyebrow">Jugadores evaluados</span>
              <strong>{data.sample_size}</strong>
            </div>
          </div>

          {data.fallback ? (
            <Alert tone="warning" title="Modo de respaldo activo">
              Menos de 3 jugadores tienen evaluaciones. Se usó la media global ({Number(data.global_mean).toFixed(2)}) y reparto reproducible para no inventar jerarquías.
            </Alert>
          ) : null}

          <div className="balance__teams">
            {data.teams.map((team) => (
              <div className="balance-team" key={team.slot} style={{ '--team-color': team.color }}>
                <div className="balance-team__head">
                  <span className="balance-team__swatch" />
                  <strong>{team.name}</strong>
                  <Badge tone="neutral">{team.count} jug.</Badge>
                </div>
                <div className="balance-team__average">Promedio ajustado <strong>{Number(team.average).toFixed(2)}</strong></div>
                <ul>
                  {team.players.map((player) => (
                    <li key={player.user_id}>
                      <span>{player.name}</span>
                      <small>{positionLabel(player.position)} · {Number(player.adjusted_rating).toFixed(2)}</small>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <details className="balance__explanation" open>
            <summary>¿Cómo se calcularon estos equipos?</summary>
            <ul>
              {(data.explanation || []).map((line) => <li key={line}>{line}</li>)}
            </ul>
          </details>

          <div className="balance__actions">
            <Button variant="primary" icon="spark" loading={applying} onClick={apply}>
              Aplicar equipos
            </Button>
            <small>Al aplicar, se reemplaza cualquier formación previa del partido.</small>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function QrPanel({ matchId, teams = [], qrCodes = [], onChanged }) {
  const toast = useToast();
  const [teamId, setTeamId] = useState(teams[0]?.id ? String(teams[0].id) : '');
  const [token, setToken] = useState(null);
  const [dataUrl, setDataUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [confirmForce, setConfirmForce] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      setDataUrl('');
      return undefined;
    }
    QRCode.toDataURL(token, {
      width: 300,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#06110C', light: '#FFFFFF' },
    })
      .then((url) => { if (active) setDataUrl(url); })
      .catch(() => { if (active) setDataUrl(''); });
    return () => { active = false; };
  }, [token]);

  const activeCode = qrCodes.find(
    (code) => Number(code.team_id) === Number(teamId) && code.status === 'active',
  );

  const generate = async (force = false) => {
    if (!teamId) {
      toast.warning('Primero forma los equipos del partido.');
      return;
    }
    if (activeCode && !force) {
      setConfirmForce(true);
      return;
    }
    setBusy(true);
    try {
      const result = await matchApi.qrGenerate(matchId, Number(teamId), force);
      setToken(result.token);
      toast.success('QR generado. El token se muestra una sola vez.');
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
      setConfirmForce(false);
    }
  };

  const copy = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      toast.success('Token copiado al portapapeles.');
    } catch {
      toast.warning('No pudimos copiar automáticamente. Selecciona el texto y cópialo manualmente.');
    }
  };

  const revoke = async (code) => {
    setRevokingId(code.id);
    try {
      await matchApi.qrRevoke(matchId, code.id);
      toast.success('QR revocado.');
      if (token && Number(code.team_id) === Number(teamId)) setToken(null);
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRevokingId(null);
    }
  };

  if (!teams.length) {
    return (
      <EmptyState
        icon="qr"
        title="Primero forma los equipos"
        text="Los códigos QR se emiten por equipo. Balancea o crea los equipos para habilitar esta sección."
        className="empty-state--inline"
      />
    );
  }

  return (
    <div className="qr-panel">
      <div className="qr-panel__controls">
        <Select label="Equipo" value={teamId} onChange={(event) => { setTeamId(event.target.value); setToken(null); }}>
          {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
        </Select>
        <Button variant="primary" icon="qr" loading={busy} onClick={() => generate(false)}>
          {activeCode ? 'Reemitir QR' : 'Generar QR'}
        </Button>
      </div>

      <Alert tone="info" title="Validación de un solo uso">
        El código se guarda de forma segura. Al validarlo, el equipo queda marcado como presente y no puede reutilizarse.
      </Alert>

      {token ? (
        <div className="qr-token">
          <div className="qr-token__image">
            {dataUrl ? <img src={dataUrl} alt="Código QR de asistencia" width="220" height="220" /> : <LoadingState compact label="Generando imagen…" />}
          </div>
          <div className="qr-token__copy">
            <span className="eyebrow">Token de un solo uso</span>
            <code>{token}</code>
            <p>Este valor no volverá a mostrarse. Compártelo solo con el equipo autorizado o proyecta el QR en la cancha.</p>
            <div className="qr-token__actions">
              <Button size="sm" variant="secondary" icon="copy" onClick={copy}>Copiar token</Button>
              <Button size="sm" variant="ghost" icon="qr" onClick={() => setToken(null)}>Ocultar</Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="qr-panel__history">
        <h4>Historial de códigos</h4>
        {qrCodes.length === 0 ? (
          <p className="muted">Todavía no se han generado QR para este partido.</p>
        ) : (
          <ul className="qr-history">
            {qrCodes.map((code) => (
              <li key={code.id}>
                <span className="qr-history__team">
                  <span className="qr-history__swatch" style={{ background: code.team_color || 'var(--lime)' }} />
                  <strong>{code.team_name}</strong>
                  <small>···{code.token_prefix}</small>
                </span>
                <Badge tone={statusTone(code.status)}>{statusLabel(code.status)}</Badge>
                <span className="qr-history__meta">
                  {code.status === 'active' ? `Vence ${formatDateTime(code.expires_at)}` : code.used_at ? `Usado ${formatDateTime(code.used_at)}` : formatDateTime(code.created_at)}
                </span>
                {code.status === 'active' ? (
                  <Button size="xs" variant="danger" icon="trash" loading={revokingId === code.id} onClick={() => revoke(code)}>Revocar</Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirmForce}
        onClose={() => setConfirmForce(false)}
        onConfirm={() => generate(true)}
        title="¿Reemitir el código QR?"
        text="El código activo de este equipo será revocado de inmediato y dejará de ser válido. Esta acción no se puede deshacer."
        confirmLabel="Sí, reemitir"
        tone="warning"
        loading={busy}
      />
    </div>
  );
}

export function RatingPanel({ matchId, participants = [], myId, canRate, onChanged }) {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => matchApi.ratings(matchId), [matchId]);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    if (!data) return;
    const mine = {};
    (data.my_ratings || []).forEach((rating) => {
      mine[rating.rated_id] = {
        score: Number(rating.score) || 0,
        comment: rating.comment || '',
      };
    });
    setDrafts(mine);
  }, [data]);

  const list = (participants.length ? participants : data?.participants || []).filter(
    (player) => Number(player.id) !== Number(myId),
  );

  const updateDraft = (id, patch) => {
    setDrafts((current) => ({
      ...current,
      [id]: { score: 0, comment: '', ...(current[id] || {}), ...patch },
    }));
  };

  const save = async (player) => {
    const draft = drafts[player.id] || { score: 0, comment: '' };
    if (!draft.score) {
      toast.warning('Selecciona de 1 a 5 estrellas antes de guardar.');
      return;
    }
    setSavingId(player.id);
    try {
      await matchApi.saveRating(matchId, {
        rated_id: player.id,
        score: draft.score,
        comment: draft.comment?.trim() || null,
      });
      toast.success(`Evaluación de ${player.name} guardada.`);
      await reload();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingId(null);
    }
  };

  if (loading) return <LoadingState compact label="Cargando evaluaciones…" />;
  if (error) return <ErrorState error={error} onRetry={reload} title="No pudimos cargar las evaluaciones" />;

  return (
    <div className="rating-panel">
      <div className="rating-panel__summary">
        <div className="rating-panel__average">
          <span>{formatRating(data?.average, '—')}</span>
          <Stars value={Number(data?.average) || 0} size={18} />
          <small>{data?.total || 0} evaluaciones en este partido</small>
        </div>
        {!canRate ? (
          <Alert tone="info">
            Solo los jugadores confirmados del partido pueden evaluar a sus compañeros, y el partido debe estar finalizado.
          </Alert>
        ) : null}
      </div>

      {canRate ? (
        <div className="rating-panel__form">
          <h4>Califica a tus compañeros</h4>
          <div className="rating-players">
            {list.map((player) => {
              const draft = drafts[player.id] || { score: 0, comment: '' };
              return (
                <div className="rating-player" key={player.id}>
                  <div className="rating-player__head">
                    <Avatar name={player.name} color={player.avatar_color} size="sm" />
                    <div>
                      <strong>{player.name}</strong>
                      <small>{positionLabel(player.position)}</small>
                    </div>
                    <Stars value={draft.score} onChange={(score) => updateDraft(player.id, { score })} size={20} />
                  </div>
                  <Input
                    placeholder="Comentario opcional (máx. 500)"
                    value={draft.comment}
                    maxLength={500}
                    onChange={(event) => updateDraft(player.id, { comment: event.target.value })}
                  />
                  <div className="rating-player__actions">
                    <span>{draft.score ? `${draft.score}/5 estrellas` : 'Sin calificar'}</span>
                    <Button size="sm" variant="primary" loading={savingId === player.id} onClick={() => save(player)}>
                      Guardar
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="rating-panel__comments">
        <h4>Comentarios recientes</h4>
        {(data?.comments || []).length === 0 ? (
          <p className="muted">Todavía no hay comentarios en este partido.</p>
        ) : (
          <ul className="comment-list">
            {data.comments.map((comment) => (
              <li key={comment.id}>
                <div className="comment-list__head">
                  <Avatar name={comment.rated_name} color={comment.rated_color} size="xs" />
                  <strong>{comment.rated_name}</strong>
                  <Stars value={Number(comment.score)} size={12} />
                  <small>por {comment.rater_name} · {formatDate(comment.created_at)}</small>
                </div>
                {comment.comment ? <p>{comment.comment}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function EventForm({ matchId, participants, teams = [], onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    player_id: '',
    type: 'goal',
    minute: '',
    assist_player_id: '',
    team_id: '',
    notes: '',
    auto_validate: false,
  });
  const [saving, setSaving] = useState(false);

  const selected = participants.find((player) => String(player.id) === String(form.player_id));
  const selectedTeamId = selected?.team_id || '';

  const submit = async (event) => {
    event.preventDefault();
    const minute = Number(form.minute);
    if (!form.player_id) {
      toast.warning('Selecciona al jugador protagonista del evento.');
      return;
    }
    if (!Number.isFinite(minute) || minute < 0 || minute > 130) {
      toast.warning('El minuto debe estar entre 0 y 130.');
      return;
    }
    setSaving(true);
    try {
      await matchApi.addEvent(matchId, {
        player_id: Number(form.player_id),
        type: form.type,
        minute,
        assist_player_id: form.type === 'goal' && form.assist_player_id ? Number(form.assist_player_id) : null,
        team_id: form.team_id ? Number(form.team_id) : (selectedTeamId ? Number(selectedTeamId) : null),
        notes: form.notes.trim() || null,
        auto_validate: Boolean(form.auto_validate),
      });
      toast.success(form.auto_validate ? 'Evento registrado y validado.' : 'Evento registrado. Queda pendiente de validación.');
      onSaved?.();
      event.target.reset?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="event-form" onSubmit={submit}>
      <div className="form-grid">
        <Select label="Tipo de evento" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} required>
          {EVENT_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </Select>
        <Input label="Minuto" type="number" min="0" max="130" value={form.minute} onChange={(event) => setForm({ ...form, minute: event.target.value })} required />
        <Select label="Jugador" value={form.player_id} onChange={(event) => setForm({ ...form, player_id: event.target.value, team_id: '', assist_player_id: '' })} required>
          <option value="">Selecciona jugador</option>
          {participants.map((player) => <option key={player.id} value={player.id}>{player.name} · {positionLabel(player.position)}</option>)}
        </Select>
        {form.type === 'goal' ? (
          <Select label="Asistencia (opcional)" value={form.assist_player_id} onChange={(event) => setForm({ ...form, assist_player_id: event.target.value })}>
            <option value="">Sin asistencia</option>
            {participants.filter((player) => String(player.id) !== String(form.player_id)).map((player) => (
              <option key={player.id} value={player.id}>{player.name}</option>
            ))}
          </Select>
        ) : null}
        {teams.length ? (
          <Select label="Equipo (opcional)" value={form.team_id || selectedTeamId} onChange={(event) => setForm({ ...form, team_id: event.target.value })} disabled={Boolean(selectedTeamId)}>
            <option value="">Sin equipo</option>
            {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </Select>
        ) : null}
        <Input label="Nota (opcional)" value={form.notes} maxLength={255} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={form.auto_validate} onChange={(event) => setForm({ ...form, auto_validate: event.target.checked })} />
        <span className="checkbox__box"><Icon name="check" size={13} /></span>
        <span className="checkbox__copy">
          <span className="checkbox__label">Validar automáticamente</span>
          <span className="checkbox__desc">Solo si tienes permisos de árbitro, organizador o administrador.</span>
        </span>
      </label>
      <div className="form-actions">
        {onCancel ? <Button variant="ghost" onClick={onCancel}>Cancelar</Button> : null}
        <Button type="submit" variant="primary" icon="plus" loading={saving}>Registrar evento</Button>
      </div>
    </form>
  );
}
