import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { matchApi } from '../api';
import { useApi, useDebounced, useDocumentTitle } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import {
  Card,
  EmptyState,
  ErrorState,
  Input,
  LinkButton,
  LoadingState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Tabs,
} from '../components/ui';
import { MatchCard } from '../components/domain';

const SCOPES = [
  { id: '', label: 'Todos', icon: 'list' },
  { id: 'upcoming', label: 'Próximos', icon: 'calendar' },
  { id: 'mine', label: 'Mis partidos', icon: 'ball' },
  { id: 'organized', label: 'Que organizo', icon: 'whistle' },
  { id: 'past', label: 'Historial', icon: 'flag' },
];

const ROLE_SCOPES = {
  referee: [
    { id: 'referee', label: 'Asignados a mí', icon: 'whistle' },
    ...SCOPES,
  ],
  admin: [
    { id: 'referee', label: 'Como árbitro', icon: 'whistle' },
    ...SCOPES,
  ],
};

const isoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const shiftDays = (days) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return isoDate(date);
};

export function Matches() {
  useDocumentTitle('Partidos');
  const { user } = useAuth();
  const location = useLocation();
  const roleScopes = ROLE_SCOPES[user?.role];
  const scopes = roleScopes || SCOPES;
  const initialScope = new URLSearchParams(location.search).get('scope') || '';
  const [scope, setScope] = useState(scopes.some((item) => item.id === initialScope) ? initialScope : '');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [timeFrom, setTimeFrom] = useState('');
  const [timeTo, setTimeTo] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search, 350);

  useEffect(() => {
    const requested = new URLSearchParams(location.search).get('scope') || '';
    if (requested && scopes.some((item) => item.id === requested)) {
      setScope(requested);
      return;
    }
    // Al navegar al calendario general sin query, se limpia el filtro de árbitro.
    if (!requested) {
      setScope((current) => (current === 'referee' ? '' : current));
    }
  }, [location.search, scopes]);

  useEffect(() => { setPage(1); }, [scope, status, debouncedSearch, dateFrom, dateTo, timeFrom, timeTo]);

  const hasFilters = Boolean(scope || status || search || dateFrom || dateTo || timeFrom || timeTo);

  const { data, loading, error, reload } = useApi(
    () => matchApi.list({
      scope,
      status,
      search: debouncedSearch,
      date_from: dateFrom,
      date_to: dateTo,
      time_from: timeFrom,
      time_to: timeTo,
      page,
      per_page: 20,
    }),
    [scope, status, debouncedSearch, dateFrom, dateTo, timeFrom, timeTo, page],
  );

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };

  const isRefereeDesk = scope === 'referee';

  const presets = useMemo(() => [
    { id: 'today', label: 'Hoy', apply: () => { setDateFrom(shiftDays(0)); setDateTo(shiftDays(0)); } },
    { id: 'tomorrow', label: 'Mañana', apply: () => { setDateFrom(shiftDays(1)); setDateTo(shiftDays(1)); } },
    {
      id: 'weekend',
      label: 'Fin de semana',
      apply: () => {
        const today = new Date();
        today.setHours(12, 0, 0, 0);
        const day = today.getDay();
        const offset = day === 6 || day === 0 ? 0 : 6 - day;
        const saturday = new Date(today);
        saturday.setDate(today.getDate() + offset);
        const sunday = new Date(saturday);
        sunday.setDate(saturday.getDate() + (day === 0 ? 0 : 1));
        setDateFrom(isoDate(saturday));
        setDateTo(isoDate(sunday));
      },
    },
  ], []);

  const clearFilters = () => {
    setScope('');
    setStatus('');
    setSearch('');
    setDateFrom('');
    setDateTo('');
    setTimeFrom('');
    setTimeTo('');
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow={isRefereeDesk ? 'Cabina arbitral' : 'Calendario'}
        title={isRefereeDesk ? 'Partidos asignados' : 'Partidos'}
        subtitle={
          isRefereeDesk
            ? 'Solo los partidos donde fuiste designado como árbitro. Desde aquí controlas planilla, eventos y QR.'
            : 'Inscríbete, revisa cupos y sigue el ciclo completo de cada partido.'
        }
        actions={
          user?.role === 'referee' ? (
            <LinkButton to="/app/qr" variant="primary" icon="qr">Validar QR</LinkButton>
          ) : (
            <LinkButton to="/app/matches/new" variant="primary" icon="plus">Crear partido</LinkButton>
          )
        }
      />

      <Card className="filters">
        <div className="filters__top">
          <Tabs tabs={scopes} active={scope} onChange={setScope} />
          <div className="filters__controls">
            <SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por título o cancha…" />
            <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filtrar por estado">
              <option value="">Todos los estados</option>
              <option value="scheduled">Programados</option>
              <option value="in_progress">En juego</option>
              <option value="finished">Finalizados</option>
              <option value="cancelled">Cancelados</option>
            </Select>
          </div>
        </div>
        <div className="filters__dates">
          <Input
            label="Desde"
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => setDateFrom(event.target.value)}
          />
          <Input
            label="Hasta"
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => setDateTo(event.target.value)}
          />
          <Input
            label="Desde hora"
            type="time"
            value={timeFrom}
            onChange={(event) => setTimeFrom(event.target.value)}
          />
          <Input
            label="Hasta hora"
            type="time"
            value={timeTo}
            onChange={(event) => setTimeTo(event.target.value)}
          />
          <div className="filters__presets" aria-label="Atajos de fecha">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="chip"
                onClick={preset.apply}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <div className="filters__summary">
          <span>{pagination.total} partido{pagination.total === 1 ? '' : 's'} encontrado{pagination.total === 1 ? '' : 's'}</span>
          {hasFilters ? (
            <button type="button" className="inline-link" onClick={clearFilters}>
              Limpiar filtros
            </button>
          ) : null}
        </div>
      </Card>

      {loading ? <LoadingState label="Buscando partidos…" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} title="No pudimos cargar los partidos" /> : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState
          icon="ball"
          title="No encontramos partidos"
          text="Prueba con otros filtros o crea el próximo partido de la comunidad."
          action={<LinkButton to="/app/matches/new" variant="primary" icon="plus">Crear partido</LinkButton>}
        />
      ) : null}

      {items.length > 0 ? (
        <>
          <div className="match-list match-list--grid">
            {items.map((match) => <MatchCard key={match.id} match={match} />)}
          </div>
          <Pagination page={Number(pagination.page)} pages={Number(pagination.pages)} onChange={setPage} total={Number(pagination.total)} perPage={Number(pagination.per_page)} />
        </>
      ) : null}
    </div>
  );
}
