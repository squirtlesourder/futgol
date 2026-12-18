import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { matchApi } from '../api';
import { useApi, useDocumentTitle } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { fieldError } from '../utils/ui';
import { fromInputDateTime, toInputDateTime } from '../utils/format';
import {
  Alert,
  Button,
  Card,
  ErrorState,
  Input,
  LinkButton,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
} from '../components/ui';

function defaultStart() {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  date.setHours(19, 0, 0, 0);
  return toInputDateTime(date.toISOString());
}

export function MatchForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  useDocumentTitle(editing ? 'Editar partido' : 'Crear partido');
  const navigate = useNavigate();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    match_date: defaultStart(),
    location: '',
    max_players: 14,
    team_size: 7,
    referee_id: '',
    registration_closes_at: '',
  });

  const { data: refereesData } = useApi(() => matchApi.referees(), []);
  const detail = useApi(() => (editing ? matchApi.get(id) : Promise.resolve(null)), [editing, id]);

  useEffect(() => {
    if (!editing || !detail.data?.match) return;
    const match = detail.data.match;
    setForm({
      title: match.title || '',
      description: match.description || '',
      match_date: toInputDateTime(match.match_date),
      location: match.location || '',
      max_players: match.max_players || 14,
      team_size: match.team_size || 7,
      referee_id: match.referee_id || '',
      registration_closes_at: toInputDateTime(match.registration_closes_at),
    });
  }, [editing, detail.data]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    const fields = {};
    if (form.title.trim().length < 4) fields.title = 'Mínimo 4 caracteres.';
    if (form.location.trim().length < 3) fields.location = 'Indica la cancha o sector.';
    if (!form.match_date) fields.match_date = 'Selecciona fecha y hora.';
    if (Number(form.team_size) * 2 > Number(form.max_players)) fields.team_size = 'La capacidad debe permitir dos equipos completos.';
    if (form.registration_closes_at && form.match_date && form.registration_closes_at > form.match_date) {
      fields.registration_closes_at = 'Debe cerrar antes del partido.';
    }
    if (Object.keys(fields).length) {
      setError({ message: 'Revisa los campos marcados.', fields });
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      match_date: fromInputDateTime(form.match_date),
      location: form.location.trim(),
      max_players: Number(form.max_players),
      team_size: Number(form.team_size),
      referee_id: form.referee_id ? Number(form.referee_id) : null,
      registration_closes_at: form.registration_closes_at ? fromInputDateTime(form.registration_closes_at) : null,
    };

    setSaving(true);
    setError(null);
    try {
      const result = editing ? await matchApi.update(id, payload) : await matchApi.create(payload);
      const matchId = result.match?.id || id;
      toast.success(editing ? 'Partido actualizado.' : 'Partido creado. Ya está abierto a inscripciones.');
      navigate(`/app/matches/${matchId}`);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  if (editing && detail.loading) return <LoadingState label="Cargando partido…" />;
  if (editing && detail.error) return <ErrorState error={detail.error} onRetry={detail.reload} title="No pudimos cargar el partido" />;
  if (editing && detail.data && !detail.data.permissions?.can_manage) {
    return (
      <div className="page">
        <Alert tone="danger" title="No puedes editar este partido">
          Solo el organizador, el árbitro asignado o un administrador pueden modificarlo.
        </Alert>
        <LinkButton to={`/app/matches/${id}`} variant="secondary" icon="arrowLeft">Volver al partido</LinkButton>
      </div>
    );
  }

  return (
    <div className="page page--narrow">
      <PageHeader
        eyebrow={editing ? 'Editar partido' : 'Nuevo partido'}
        title={editing ? 'Ajusta los detalles del partido' : 'Organiza el próximo partido'}
        subtitle="La fecha, la capacidad y el árbitro quedan disponibles de inmediato para los jugadores."
        actions={<LinkButton to={editing ? `/app/matches/${id}` : '/app/matches'} variant="ghost" icon="arrowLeft">Volver</LinkButton>}
      />

      {error ? (
        <Alert tone="danger" title="No pudimos guardar el partido">{error.message}</Alert>
      ) : null}

      <Card>
        <form className="stack-form" onSubmit={submit}>
          <Input
            label="Título del partido"
            placeholder="Ej: Futgool Night · Cancha 3"
            value={form.title}
            error={fieldError(error, 'title')}
            maxLength={120}
            onChange={(event) => update({ title: event.target.value })}
            required
          />
          <Textarea
            label="Descripción"
            placeholder="Reglas, nivel, referencias de la cancha…"
            rows={4}
            maxLength={2000}
            value={form.description}
            error={fieldError(error, 'description')}
            onChange={(event) => update({ description: event.target.value })}
          />

          <div className="form-grid">
            <Input
              label="Fecha y hora"
              type="datetime-local"
              value={form.match_date}
              error={fieldError(error, 'match_date')}
              onChange={(event) => update({ match_date: event.target.value })}
              required
            />
            <Input
              label="Cierre de inscripción"
              type="datetime-local"
              hint="Opcional. Debe ser antes del partido."
              value={form.registration_closes_at}
              error={fieldError(error, 'registration_closes_at')}
              onChange={(event) => update({ registration_closes_at: event.target.value })}
            />
            <Input
              label="Cancha / ubicación"
              icon="pin"
              placeholder="Ej: Complejo Deportivo Ñuñoa"
              maxLength={150}
              value={form.location}
              error={fieldError(error, 'location')}
              onChange={(event) => update({ location: event.target.value })}
              required
            />
            <Select
              label="Árbitro"
              hint="Opcional. Podrá validar eventos y QR."
              value={form.referee_id}
              error={fieldError(error, 'referee_id')}
              onChange={(event) => update({ referee_id: event.target.value })}
            >
              <option value="">Sin árbitro asignado</option>
              {(refereesData?.items || []).map((referee) => (
                <option key={referee.id} value={referee.id}>{referee.name}</option>
              ))}
            </Select>
            <Input
              label="Capacidad total"
              type="number"
              min="2"
              max="40"
              value={form.max_players}
              error={fieldError(error, 'max_players')}
              onChange={(event) => update({ max_players: event.target.value })}
              required
            />
            <Input
              label="Jugadores por equipo"
              type="number"
              min="1"
              max="20"
              hint={`Capacidad sugerida: ${Number(form.team_size) * 2} jugadores.`}
              value={form.team_size}
              error={fieldError(error, 'team_size')}
              onChange={(event) => update({ team_size: event.target.value })}
              required
            />
          </div>

          <Alert tone="info">
            El partido se crea como <strong>programado</strong>. Los jugadores pueden inscribirse hasta completar la capacidad;
            el resto pasa a lista de espera y asciende automáticamente si alguien cancela.
          </Alert>

          <div className="form-actions">
            <LinkButton to={editing ? `/app/matches/${id}` : '/app/matches'} variant="ghost">Cancelar</LinkButton>
            <Button type="submit" variant="primary" icon={editing ? 'check' : 'plus'} loading={saving}>
              {editing ? 'Guardar cambios' : 'Crear partido'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
