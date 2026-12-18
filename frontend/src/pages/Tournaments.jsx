import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { tournamentApi } from '../api';
import { useApi, useDocumentTitle } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { fieldError } from '../utils/ui';
import { statusLabel, statusTone } from '../utils/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  ProgressBar,
  SectionHeader,
  Select,
  StatTile,
  Tabs,
  Textarea,
} from '../components/ui';

const STATUS_TABS = [
  { id: '', label: 'Todos', icon: 'list' },
  { id: 'open', label: 'Abiertos', icon: 'trophy' },
  { id: 'in_progress', label: 'En juego', icon: 'whistle' },
  { id: 'draft', label: 'Borradores', icon: 'edit' },
  { id: 'finished', label: 'Finalizados', icon: 'flag' },
];

const EMPTY_FORM = {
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

export function Tournaments() {
  useDocumentTitle('Torneos');
  const toast = useToast();
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { setPage(1); }, [status]);

  const { data, loading, error: loadError, reload } = useApi(
    () => tournamentApi.list({ status, page, per_page: 20 }),
    [status, page],
  );

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };
  const active = items.filter((item) => ['open', 'in_progress'].includes(item.status));
  const totalTeams = items.reduce((sum, item) => sum + Number(item.team_count || 0), 0);
  const totalFixtures = items.reduce((sum, item) => sum + Number(item.fixture_count || 0), 0);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setError(null);
    setCreateOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    const fields = {};
    if (form.name.trim().length < 4) fields.name = 'Mínimo 4 caracteres.';
    if (Number(form.max_teams) < 2) fields.max_teams = 'Se necesitan al menos 2 equipos.';
    if (Number(form.team_size) < 1) fields.team_size = 'Indica jugadores por equipo.';
    if (form.start_date && form.end_date && form.end_date < form.start_date) fields.end_date = 'Debe ser posterior al inicio.';
    if (Object.keys(fields).length) {
      setError({ message: 'Revisa los campos marcados.', fields });
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const result = await tournamentApi.create({
        name: form.name.trim(),
        description: form.description.trim() || null,
        format: form.format,
        max_teams: Number(form.max_teams),
        team_size: Number(form.team_size),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        location: form.location.trim() || null,
        rules: form.rules.trim() || null,
        points_win: Number(form.points_win),
        points_draw: Number(form.points_draw),
      });
      toast.success('Torneo creado en borrador. Agrega equipos y genera el fixture.');
      setCreateOpen(false);
      navigate(`/app/tournaments/${result.tournament.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Competencia"
        title="Torneos"
        subtitle="Liga o eliminación directa, reglas propias, fixtures, tabla de posiciones y cuadro final."
        actions={<Button variant="primary" icon="plus" onClick={openCreate}>Crear torneo</Button>}
      />

      <section className="mini-stats">
        <StatTile icon="trophy" label="Torneos activos" value={active.length} hint="Abiertos o en juego en esta página" />
        <StatTile icon="shield" label="Equipos inscritos" value={totalTeams} hint="En los torneos de esta página" tone="blue" />
        <StatTile icon="list" label="Partidos de fixture" value={totalFixtures} hint="Cruces de esta página" tone="violet" />
      </section>

      <Card className="filters">
        <div className="filters__top">
          <Tabs tabs={STATUS_TABS} active={status} onChange={setStatus} />
        </div>
        <div className="filters__summary">
          <span>{pagination.total} torneo{pagination.total === 1 ? '' : 's'}</span>
          {status ? (
            <button type="button" className="inline-link" onClick={() => setStatus('')}>Ver todos</button>
          ) : null}
        </div>
      </Card>

      {loading ? <LoadingState label="Cargando torneos…" /> : null}
      {loadError ? <ErrorState error={loadError} onRetry={reload} title="No pudimos cargar los torneos" /> : null}

      {!loading && !loadError && items.length === 0 ? (
        <EmptyState
          icon="trophy"
          title="No hay torneos en esta vista"
          text="Crea un torneo, invita a los equipos y genera el fixture cuando estén listos."
          action={<Button variant="primary" icon="plus" onClick={openCreate}>Crear torneo</Button>}
        />
      ) : null}

      {items.length > 0 ? (
        <>
          <div className="tournament-grid">
          {items.map((tournament) => {
            const teamPercent = Number(tournament.max_teams)
              ? Math.round((Number(tournament.team_count) / Number(tournament.max_teams)) * 100)
              : 0;
            return (
              <Link to={`/app/tournaments/${tournament.id}`} className="tournament-card" key={tournament.id}>
                <div className="tournament-card__top">
                  <span className="tournament-card__icon"><Icon name="trophy" size={22} /></span>
                  <Badge tone={statusTone(tournament.status)} dot>{statusLabel(tournament.status)}</Badge>
                </div>
                <h3>{tournament.name}</h3>
                <p>{tournament.description || 'Torneo de la comunidad Futgool.'}</p>
                <div className="tournament-card__meta">
                  <span><Icon name="users" size={14} /> {tournament.team_count}/{tournament.max_teams} equipos</span>
                  <span><Icon name="list" size={14} /> {tournament.fixture_count} partidos</span>
                  <span><Icon name="flag" size={14} /> {tournament.format === 'league' ? 'Liga' : 'Eliminación'}</span>
                </div>
                <ProgressBar value={Number(tournament.team_count)} max={Number(tournament.max_teams)} label="Cupo de equipos" />
                <div className="tournament-card__footer">
                  <span>{tournament.location || 'Sede por definir'}</span>
                  {tournament.champion_name ? (
                    <Badge tone="amber"><Icon name="trophy" size={12} /> {tournament.champion_name}</Badge>
                  ) : (
                    <span className="muted">Organiza {tournament.creator_name}</span>
                  )}
                </div>
              </Link>
            );
          })}
          </div>
          <Pagination page={Number(pagination.page)} pages={Number(pagination.pages)} onChange={setPage} total={Number(pagination.total)} perPage={Number(pagination.per_page)} />
        </>
      ) : null}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Crear torneo"
        subtitle="Se crea en borrador para que configures equipos antes de abrir inscripciones."
        size="lg"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button variant="primary" icon="plus" loading={saving} onClick={submit}>Crear torneo</Button>
          </>
        )}
      >
        {error ? <Alert tone="danger" title="No pudimos crear el torneo">{error.message}</Alert> : null}
        <form className="stack-form" onSubmit={submit}>
          <Input
            label="Nombre del torneo"
            placeholder="Ej: Copa Futgool Apertura 2026"
            value={form.name}
            error={fieldError(error, 'name')}
            maxLength={120}
            onChange={(event) => update({ name: event.target.value })}
            required
          />
          <Textarea
            label="Descripción"
            rows={3}
            maxLength={2000}
            placeholder="Presentación del torneo, categoría o nivel…"
            value={form.description}
            error={fieldError(error, 'description')}
            onChange={(event) => update({ description: event.target.value })}
          />
          <div className="form-grid">
            <Select label="Formato" value={form.format} onChange={(event) => update({ format: event.target.value })}>
              <option value="league">Liga (todos contra todos)</option>
              <option value="knockout">Eliminación directa</option>
            </Select>
            <Input
              label="Máximo de equipos"
              type="number"
              min="2"
              max="32"
              value={form.max_teams}
              error={fieldError(error, 'max_teams')}
              onChange={(event) => update({ max_teams: event.target.value })}
              required
            />
            <Input
              label="Jugadores por equipo"
              type="number"
              min="1"
              max="20"
              value={form.team_size}
              error={fieldError(error, 'team_size')}
              onChange={(event) => update({ team_size: event.target.value })}
              required
            />
            <Input
              label="Sede"
              icon="pin"
              maxLength={150}
              placeholder="Ej: Complejo Ñuñoa"
              value={form.location}
              error={fieldError(error, 'location')}
              onChange={(event) => update({ location: event.target.value })}
            />
            <Input
              label="Fecha de inicio"
              type="date"
              value={form.start_date}
              error={fieldError(error, 'start_date')}
              onChange={(event) => update({ start_date: event.target.value })}
            />
            <Input
              label="Fecha de término"
              type="date"
              value={form.end_date}
              error={fieldError(error, 'end_date')}
              onChange={(event) => update({ end_date: event.target.value })}
            />
            <Input
              label="Puntos por victoria"
              type="number"
              min="0"
              max="9"
              value={form.points_win}
              error={fieldError(error, 'points_win')}
              onChange={(event) => update({ points_win: event.target.value })}
            />
            <Input
              label="Puntos por empate"
              type="number"
              min="0"
              max="9"
              value={form.points_draw}
              error={fieldError(error, 'points_draw')}
              onChange={(event) => update({ points_draw: event.target.value })}
            />
          </div>
          <Textarea
            label="Reglas del torneo"
            rows={4}
            maxLength={3000}
            placeholder="Puntaje, desempates, tarjetas, requisitos de inscripción…"
            value={form.rules}
            error={fieldError(error, 'rules')}
            onChange={(event) => update({ rules: event.target.value })}
          />
        </form>
        <Alert tone="info">
          El fixture se genera cuando existan al menos dos equipos. Los partidos creados quedan enlazados al torneo y actualizan la tabla al finalizar.
        </Alert>
      </Modal>
    </div>
  );
}
