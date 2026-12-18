import { useEffect, useRef, useState } from 'react';
import { playerApi } from '../api';
import { useApi, useDebounced, useDocumentTitle } from '../hooks/useApi';
import {
  Card,
  EmptyState,
  ErrorState,
  Icon,
  LinkButton,
  LoadingState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatTile,
  Tabs,
} from '../components/ui';
import { PlayerCard } from '../components/domain';
import { POSITIONS } from '../utils/format';

const POSITION_TABS = [
  { id: '', label: 'Todos' },
  ...POSITIONS.map((position) => ({ id: position.value, label: position.label })),
];

export function Players() {
  useDocumentTitle('Jugadores');
  const [search, setSearch] = useState('');
  const [position, setPosition] = useState('');
  const [skill, setSkill] = useState('');
  const [looking, setLooking] = useState(false);
  const [sort, setSort] = useState('rating');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search, 350);
  const filtersRef = useRef(null);
  const gridRef = useRef(null);

  useEffect(() => { setPage(1); }, [debouncedSearch, position, skill, looking, sort]);

  // Al cambiar de página volvemos al inicio del listado sin perder de vista los filtros fijos.
  const changePage = (next) => {
    if (next === page || next < 1) return;
    const filters = filtersRef.current;
    const grid = gridRef.current;
    let target = null;
    if (filters && grid) {
      const style = window.getComputedStyle(filters);
      const filterHeight = filters.getBoundingClientRect().height;
      const gridTop = grid.getBoundingClientRect().top + window.scrollY;
      if (style.position === 'sticky') {
        const stickyTop = parseFloat(style.top) || 0;
        target = gridTop - filterHeight - stickyTop - 14;
      } else {
        const topbar = document.querySelector('.mobile-topbar');
        const topbarHeight = topbar ? topbar.getBoundingClientRect().height : 0;
        target = gridTop - filterHeight - topbarHeight - 28;
      }
    }
    setPage(next);
    if (target !== null) {
      window.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
    }
  };

  const { data, loading, error, reload } = useApi(
    () => playerApi.list({
      search: debouncedSearch,
      position,
      skill_level: skill,
      looking_for_team: looking ? 1 : '',
      sort,
      page,
      per_page: 20,
    }),
    [debouncedSearch, position, skill, looking, sort, page],
  );

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };
  const rated = items.filter((player) => Number(player.ratings_count) > 0);
  const bestRating = rated.length
    ? Math.max(...rated.map((player) => Number(player.avg_rating))).toFixed(2)
    : '—';
  const totalGoals = items.reduce((sum, player) => sum + Number(player.goals || 0), 0);

  return (
    <div className="page page--sticky-filters">
      <PageHeader
        eyebrow="Comunidad"
        title="Jugadores"
        subtitle="Perfiles deportivos con promedio real, historial, evolución y comparación cara a cara."
        actions={<LinkButton to="/app/compare" variant="secondary" icon="swap">Comparar jugadores</LinkButton>}
      />

      <section className="mini-stats">
        <StatTile icon="users" label="Jugadores listados" value={pagination.total} hint="Cuentas activas con rol jugador" />
        <StatTile icon="star" label="Mejor promedio visible" value={bestRating} hint="Sobre los jugadores de esta página" tone="amber" />
        <StatTile icon="ball" label="Goles acumulados" value={totalGoals} hint="Eventos validados en la página actual" tone="blue" />
      </section>

      <Card className="filters" ref={filtersRef}>
        <div className="filters__top">
          <Tabs tabs={POSITION_TABS.slice(0, 4)} active={position} onChange={setPosition} />
          <div className="filters__controls">
            <SearchInput
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre, apodo, ciudad o disponibilidad…"
            />
            <Select
              value={position}
              onChange={(event) => setPosition(event.target.value)}
              aria-label="Filtrar por posición"
            >
              <option value="">Todas las posiciones</option>
              {POSITIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select>
          </div>
        </div>
        <div className="filters__selects">
          <Select label="Nivel" value={skill} onChange={(event) => setSkill(event.target.value)}>
            <option value="">Todos los niveles</option>
            <option value="principiante">Principiante</option>
            <option value="intermedio">Intermedio</option>
            <option value="avanzado">Avanzado</option>
            <option value="competitivo">Competitivo</option>
          </Select>
          <Select label="Ordenar por" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="rating">Mejor reputación</option>
            <option value="experience">Más experiencia</option>
            <option value="name">Nombre A–Z</option>
            <option value="recent">Más nuevos</option>
          </Select>
          <label className="checkbox filters__toggle">
            <input type="checkbox" checked={looking} onChange={(event) => setLooking(event.target.checked)} />
            <span className="checkbox__box"><Icon name="check" size={13} /></span>
            <span className="checkbox__copy">
              <span className="checkbox__label">Solo quienes buscan equipo</span>
            </span>
          </label>
        </div>
        <div className="filters__summary">
          <span>{pagination.total} jugador{pagination.total === 1 ? '' : 'es'} encontrado{pagination.total === 1 ? '' : 's'}</span>
          {(search || position || skill || looking || sort !== 'rating') ? (
            <button
              type="button"
              className="inline-link"
              onClick={() => { setSearch(''); setPosition(''); setSkill(''); setLooking(false); setSort('rating'); }}
            >
              Limpiar filtros
            </button>
          ) : null}
        </div>
      </Card>

      {loading ? <LoadingState label="Cargando jugadores…" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} title="No pudimos cargar los jugadores" /> : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState
          icon="users"
          title="No encontramos jugadores"
          text="Prueba con otra búsqueda o revisa el filtro de posición."
        />
      ) : null}

      {items.length > 0 ? (
        <>
          <div className="player-grid" ref={gridRef}>
            {items.map((player) => <PlayerCard key={player.id} player={player} />)}
          </div>
          <Pagination page={Number(pagination.page)} pages={Number(pagination.pages)} onChange={changePage} total={Number(pagination.total)} perPage={Number(pagination.per_page)} />
        </>
      ) : null}
    </div>
  );
}
