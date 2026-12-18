import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clanApi } from '../api';
import { useApi, useDocumentTitle, useDebounced } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { fieldError } from '../utils/ui';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatTile,
  Tabs,
  Textarea,
} from '../components/ui';
import { ClanCard } from '../components/domain';

const EMPTY_FORM = {
  name: '',
  tag: '',
  description: '',
  color: '#1FD18A',
  is_open: 1,
};

const SCOPES = [
  { id: 'all', label: 'Todos', icon: 'shield' },
  { id: 'mine', label: 'Mis clanes', icon: 'check' },
  { id: 'pending', label: 'Pendientes', icon: 'clock' },
];

export function Clans() {
  useDocumentTitle('Clanes');
  const toast = useToast();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search);
  const [scope, setScope] = useState('all');
  const [access, setAccess] = useState('');
  const [sort, setSort] = useState('activity');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { setPage(1); }, [debouncedSearch, scope, access, sort]);

  const { data, loading, error: loadError, reload } = useApi(
    () => clanApi.list({
      search: debouncedSearch,
      membership: scope === 'all' ? '' : scope,
      access,
      sort,
      page,
      per_page: 20,
    }),
    [debouncedSearch, scope, access, sort, page],
  );

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };
  const summary = data?.summary || {};
  const visible = items;

  const myClans = Number(summary.my_clans || 0);
  const pending = Number(summary.pending_requests || 0);
  const totalMembers = Number(summary.members || 0);
  const hasFilters = Boolean(search || scope !== 'all' || access || sort !== 'activity');

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setError(null);
    setCreateOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    const fields = {};
    if (form.name.trim().length < 3) fields.name = 'Mínimo 3 caracteres.';
    const tag = form.tag.replace(/[^a-zA-Z0-9]/g, '');
    if (tag.length < 2) fields.tag = 'Entre 2 y 8 letras o números.';
    if (Object.keys(fields).length) {
      setError({ message: 'Revisa los campos marcados.', fields });
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await clanApi.create({
        name: form.name.trim(),
        tag,
        description: form.description.trim() || null,
        color: form.color,
        is_open: Number(form.is_open),
      });
      toast.success('Clan creado. Ya eres el líder.');
      setCreateOpen(false);
      navigate(`/app/clans/${result.clan.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Comunidad"
        title="Clanes"
        subtitle="Equipos estables de la comunidad: muro privado, jerarquías, desafíos y partidos entre clanes."
        actions={<Button variant="primary" icon="plus" onClick={openCreate}>Crear clan</Button>}
      />

      <section className="mini-stats">
        <StatTile icon="shield" label="Clanes" value={summary.clans || 0} hint="En la comunidad" />
        <StatTile icon="users" label="Miembros activos" value={totalMembers} hint="Suma de todos los clanes" tone="blue" />
        <StatTile icon="check" label="Mis clanes" value={myClans} hint="Donde participas" tone="violet" />
        <StatTile icon="clock" label="Solicitudes" value={pending} hint="Esperando aprobación" tone="amber" />
      </section>

      <Card className="filters">
        <div className="filters__top filters__top--split">
          <Tabs
            tabs={SCOPES.map((item) => ({
              ...item,
              count: item.id === 'all' ? summary.clans || 0 : item.id === 'mine' ? myClans : pending,
            }))}
            active={scope}
            onChange={setScope}
          />
          <SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar clan, tag o descripción…" />
        </div>
        <div className="filters__selects">
          <Select label="Tipo de ingreso" value={access} onChange={(event) => setAccess(event.target.value)}>
            <option value="">Cualquier tipo</option>
            <option value="open">Abiertos</option>
            <option value="request">Con solicitud</option>
          </Select>
          <Select label="Ordenar por" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="activity">Actividad reciente</option>
            <option value="members">Más miembros</option>
            <option value="name">Nombre A–Z</option>
            <option value="newest">Más nuevos</option>
          </Select>
          {hasFilters ? (
            <button
              type="button"
              className="inline-link filters__reset"
              onClick={() => { setSearch(''); setScope('all'); setAccess(''); setSort('activity'); }}
            >
              Limpiar filtros
            </button>
          ) : null}
        </div>
        <div className="filters__summary">
          <span>{pagination.total} clan{pagination.total === 1 ? '' : 'es'} encontrado{pagination.total === 1 ? '' : 's'}</span>
          <span>{summary.open_clans || 0} abiertos al ingreso inmediato</span>
        </div>
      </Card>

      {loading ? <LoadingState label="Cargando clanes…" /> : null}
      {loadError ? <ErrorState error={loadError} onRetry={reload} title="No pudimos cargar los clanes" /> : null}

      {!loading && !loadError && visible.length === 0 ? (
        <EmptyState
          icon="shield"
          title={hasFilters ? 'No encontramos clanes con esos filtros' : 'Todavía no hay clanes aquí'}
          text={hasFilters ? 'Prueba con otro nombre, tag o tipo de ingreso.' : 'Crea el primer clan y empieza a reunir a tu equipo.'}
          action={<Button variant="primary" icon="plus" onClick={openCreate}>Crear clan</Button>}
        />
      ) : null}

      {visible.length > 0 ? (
        <>
          <div className="clan-grid">
            {visible.map((clan) => <ClanCard clan={clan} key={clan.id} />)}
          </div>
          <Pagination page={Number(pagination.page)} pages={Number(pagination.pages)} onChange={setPage} total={Number(pagination.total)} perPage={Number(pagination.per_page)} />
        </>
      ) : null}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Crear clan"
        subtitle="Quedarás como líder. Los clanes abiertos aceptan miembros al instante."
        size="md"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button variant="primary" icon="plus" loading={saving} onClick={submit}>Crear clan</Button>
          </>
        )}
      >
        {error ? <Alert tone="danger" title="No pudimos crear el clan">{error.message}</Alert> : null}
        <form className="stack-form" onSubmit={submit}>
          <Input
            label="Nombre del clan"
            placeholder="Ej: Deportivo Ñuñoa"
            maxLength={80}
            value={form.name}
            error={fieldError(error, 'name')}
            onChange={(event) => update({ name: event.target.value })}
            required
          />
          <div className="form-grid">
            <Input
              label="Tag (2 a 8 caracteres)"
              placeholder="Ej: NUN"
              maxLength={8}
              value={form.tag}
              error={fieldError(error, 'tag')}
              onChange={(event) => update({ tag: event.target.value.toUpperCase() })}
              required
            />
            <Input
              label="Color del clan"
              type="color"
              value={form.color}
              onChange={(event) => update({ color: event.target.value })}
            />
            <Select label="Tipo de ingreso" value={form.is_open} onChange={(event) => update({ is_open: event.target.value })}>
              <option value={1}>Abierto · se une al instante</option>
              <option value={0}>Con solicitud · el líder aprueba</option>
            </Select>
          </div>
          <Textarea
            label="Descripción"
            rows={4}
            maxLength={500}
            placeholder="Identidad, barrio, nivel de juego, horarios habituales…"
            value={form.description}
            error={fieldError(error, 'description')}
            onChange={(event) => update({ description: event.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
}
