import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { playerApi } from '../api';
import { useApi, useDocumentTitle } from '../hooks/useApi';
import {
  Alert,
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  LinkButton,
  LoadingState,
  PageHeader,
  SectionHeader,
  Select,
  StatTile,
  Stars,
} from '../components/ui';
import { StatComparison } from '../components/domain';
import {
  formatDate,
  formatRating,
  playerResult,
  positionLabel,
  resultLabel,
} from '../utils/format';

export function Compare() {
  useDocumentTitle('Comparar jugadores');
  const [params, setParams] = useSearchParams();
  const a = params.get('a') || '';
  const b = params.get('b') || '';

  const players = useApi(() => playerApi.list({ per_page: 60 }), []);
  const comparison = useApi(
    () => (a && b && a !== b ? playerApi.compare(a, b) : Promise.resolve(null)),
    [a, b],
  );

  const options = useMemo(() => players.data?.items || [], [players.data]);
  const data = comparison.data;
  const samePlayer = a && b && a === b;

  const setPlayer = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const swap = () => {
    const next = new URLSearchParams(params);
    next.set('a', b);
    next.set('b', a);
    setParams(next, { replace: true });
  };

  const statsRows = data ? [
    { label: 'Partidos jugados', a: data.stats_a.matches_played, b: data.stats_b.matches_played },
    { label: 'Victorias', a: data.stats_a.wins, b: data.stats_b.wins },
    { label: 'Empates', a: data.stats_a.draws, b: data.stats_b.draws },
    { label: 'Derrotas', a: data.stats_a.losses, b: data.stats_b.losses },
    { label: 'Goles', a: data.stats_a.goals, b: data.stats_b.goals },
    { label: 'Asistencias', a: data.stats_a.assists, b: data.stats_b.assists },
    { label: 'Rating promedio', a: data.stats_a.avg_rating, b: data.stats_b.avg_rating, format: (value) => formatRating(value) },
    { label: 'Evaluaciones', a: data.stats_a.ratings_count, b: data.stats_b.ratings_count },
  ] : [];

  return (
    <div className="page compare-page">
      <PageHeader
        eyebrow="Cara a cara"
        title="Comparar jugadores"
        subtitle="Contrasta estadísticas reales y el historial directo de dos jugadores de la comunidad."
        actions={<LinkButton to="/app/players" variant="ghost" icon="arrowLeft">Volver a jugadores</LinkButton>}
      />

      <Card className="compare-picker">
        <div className="compare-picker__side">
          <span className="eyebrow">Jugador A</span>
          <Select value={a} onChange={(event) => setPlayer('a', event.target.value)} aria-label="Seleccionar jugador A">
            <option value="">Selecciona un jugador</option>
            {options.map((player) => (
              <option key={player.id} value={player.id}>{player.name} · {positionLabel(player.position)}</option>
            ))}
          </Select>
          {data?.player_a ? (
            <Link to={`/app/players/${data.player_a.id}`} className="compare-picker__link">
              <Avatar name={data.player_a.name} color={data.player_a.avatar_color} size="sm" />
              <span>{data.player_a.name}</span>
              <Icon name="external" size={14} />
            </Link>
          ) : null}
        </div>

        <button
          type="button"
          className="compare-picker__swap"
          onClick={swap}
          disabled={!a || !b}
          aria-label="Intercambiar jugadores"
          title="Intercambiar jugadores"
        >
          <Icon name="swap" size={20} />
        </button>

        <div className="compare-picker__side">
          <span className="eyebrow">Jugador B</span>
          <Select value={b} onChange={(event) => setPlayer('b', event.target.value)} aria-label="Seleccionar jugador B">
            <option value="">Selecciona un jugador</option>
            {options.map((player) => (
              <option key={player.id} value={player.id}>{player.name} · {positionLabel(player.position)}</option>
            ))}
          </Select>
          {data?.player_b ? (
            <Link to={`/app/players/${data.player_b.id}`} className="compare-picker__link">
              <Avatar name={data.player_b.name} color={data.player_b.avatar_color} size="sm" />
              <span>{data.player_b.name}</span>
              <Icon name="external" size={14} />
            </Link>
          ) : null}
        </div>
      </Card>

      {players.loading ? <LoadingState compact label="Cargando jugadores…" /> : null}
      {players.error ? <ErrorState error={players.error} onRetry={players.reload} title="No pudimos cargar la lista de jugadores" /> : null}

      {samePlayer ? (
        <Alert tone="warning" title="Elige dos jugadores distintos">El mismo jugador no puede compararse consigo mismo.</Alert>
      ) : null}

      {!a || !b ? (
        <EmptyState
          icon="swap"
          title="Selecciona dos jugadores"
          text="Usa los selectores de arriba para elegir el cara a cara que quieres revisar."
          className="empty-state--inline"
        />
      ) : null}

      {a && b && !samePlayer && comparison.loading ? <LoadingState label="Calculando el cara a cara…" /> : null}
      {a && b && !samePlayer && comparison.error ? (
        <ErrorState error={comparison.error} onRetry={comparison.reload} title="No pudimos comparar a estos jugadores" />
      ) : null}

      {data ? (
        <>
          <section className="compare-hero">
            <Link to={`/app/players/${data.player_a.id}`} className="compare-hero__player">
              <Avatar name={data.player_a.name} color={data.player_a.avatar_color} size="xl" />
              <div>
                <h2>{data.player_a.name}</h2>
                <p>{positionLabel(data.player_a.position)} · {data.player_a.city || 'Sin ciudad'}</p>
                <div className="compare-hero__rating">
                  <Stars value={Number(data.player_a.avg_rating) || 0} size={15} />
                  <strong>{formatRating(data.player_a.avg_rating)}</strong>
                </div>
              </div>
            </Link>

            <div className="compare-hero__summary">
              <span className="eyebrow">Enfrentamientos directos</span>
              <strong>{data.h2h_summary.matches}</strong>
              <small>partidos jugados juntos o enfrentados</small>
              <div className="compare-hero__scoreline">
                <span><strong>{data.h2h_summary.wins_a}</strong> victorias A</span>
                <span><strong>{data.h2h_summary.draws}</strong> empates</span>
                <span><strong>{data.h2h_summary.wins_b}</strong> victorias B</span>
              </div>
            </div>

            <Link to={`/app/players/${data.player_b.id}`} className="compare-hero__player compare-hero__player--b">
              <Avatar name={data.player_b.name} color={data.player_b.avatar_color} size="xl" />
              <div>
                <h2>{data.player_b.name}</h2>
                <p>{positionLabel(data.player_b.position)} · {data.player_b.city || 'Sin ciudad'}</p>
                <div className="compare-hero__rating">
                  <Stars value={Number(data.player_b.avg_rating) || 0} size={15} />
                  <strong>{formatRating(data.player_b.avg_rating)}</strong>
                </div>
              </div>
            </Link>
          </section>

          <div className="compare-grid">
            <Card>
              <SectionHeader eyebrow="Estadísticas" title="Comparación general" subtitle="Barras proporcionales por métrica." />
              <StatComparison rows={statsRows} playerA={data.player_a} playerB={data.player_b} />
            </Card>

            <div className="stack">
              <Card>
                <SectionHeader eyebrow="Resumen" title="Diferencia clave" />
                <div className="compare-tiles">
                  <StatTile icon="star" label="Rating A" value={formatRating(data.stats_a.avg_rating)} hint={`${data.stats_a.ratings_count} evaluaciones`} />
                  <StatTile icon="star" label="Rating B" value={formatRating(data.stats_b.avg_rating)} hint={`${data.stats_b.ratings_count} evaluaciones`} tone="blue" />
                  <StatTile icon="ball" label="Goles A / B" value={`${data.stats_a.goals} / ${data.stats_b.goals}`} hint="Eventos validados" tone="amber" />
                  <StatTile icon="target" label="Asist. A / B" value={`${data.stats_a.assists} / ${data.stats_b.assists}`} hint="Asistencias validadas" tone="violet" />
                </div>
              </Card>

              {data.h2h_message ? (
                <Alert tone={data.enough_data ? 'info' : 'warning'} title={data.enough_data ? 'Historial directo' : 'Muestra limitada'}>
                  {data.h2h_message}
                </Alert>
              ) : null}
            </div>
          </div>

          <Card>
            <SectionHeader
              eyebrow="Historial directo"
              title="Partidos en común"
              subtitle="Se consideran partidos finalizados donde ambos jugadores estuvieron en equipos distintos."
            />
            {data.h2h.length === 0 ? (
              <EmptyState icon="swap" title="Sin enfrentamientos directos" text={data.h2h_message || 'Aún no comparten partidos finalizados en equipos rivales.'} className="empty-state--inline" />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Partido</th>
                      <th>Fecha</th>
                      <th>Marcador</th>
                      <th>Resultado para {data.player_a.name.split(' ')[0]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.h2h.map((row) => {
                      const result = playerResult(row, row.slot_a);
                      return (
                        <tr key={row.match_id}>
                          <td>
                            <Link to={`/app/matches/${row.match_id}`} className="inline-link">
                              {row.match_title} <Icon name="arrowRight" size={13} />
                            </Link>
                          </td>
                          <td>{formatDate(row.match_date)}</td>
                          <td><strong>{row.home_score} : {row.away_score}</strong></td>
                          <td>
                            <Badge tone={result === 'win' ? 'lime' : result === 'draw' ? 'blue' : result === 'loss' ? 'red' : 'neutral'}>
                              {resultLabel(result)}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
