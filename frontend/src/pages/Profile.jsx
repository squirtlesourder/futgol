import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api';
import { useDocumentTitle } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fieldError } from '../utils/ui';
import { FEET, formatDate, formatRating, POSITIONS, positionLabel, roleLabel } from '../utils/format';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Icon,
  Input,
  LinkButton,
  PageHeader,
  ProgressBar,
  SectionHeader,
  Select,
  Stars,
  StatTile,
  Textarea,
} from '../components/ui';

const EMPTY_PASSWORD = { current_password: '', new_password: '', confirm: '' };
const SKILL_LEVELS = [
  { value: 'principiante', label: 'Principiante · aprendiendo' },
  { value: 'intermedio', label: 'Intermedio · juego habitual' },
  { value: 'avanzado', label: 'Avanzado · competitivo' },
  { value: 'competitivo', label: 'Competitivo · alto ritmo' },
];

export function Profile() {
  useDocumentTitle('Mi perfil');
  const { user, stats, updateLocalUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    name: '',
    nickname: '',
    position: 'polivalente',
    secondary_position: '',
    dominant_foot: 'derecha',
    skill_level: 'intermedio',
    birthdate: '',
    height_cm: '',
    weight_kg: '',
    preferred_number: '',
    city: '',
    availability: '',
    looking_for_team: false,
    bio: '',
    avatar_color: '#1FD18A',
  });
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [passwordForm, setPasswordForm] = useState(EMPTY_PASSWORD);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState(null);

  useEffect(() => {
    if (!user) return;
    const profile = user.profile || {};
    setForm({
      name: user.name || '',
      nickname: profile.nickname || '',
      position: profile.position || 'polivalente',
      secondary_position: profile.secondary_position || '',
      dominant_foot: profile.dominant_foot || 'derecha',
      skill_level: profile.skill_level || 'intermedio',
      birthdate: profile.birthdate ? String(profile.birthdate).slice(0, 10) : '',
      height_cm: profile.height_cm ?? '',
      weight_kg: profile.weight_kg ?? '',
      preferred_number: profile.preferred_number ?? '',
      city: profile.city || '',
      availability: profile.availability || '',
      looking_for_team: Boolean(profile.looking_for_team),
      bio: profile.bio || '',
      avatar_color: profile.avatar_color || '#1FD18A',
    });
  }, [user]);

  if (!user) return null;

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const updatePassword = (patch) => setPasswordForm((current) => ({ ...current, ...patch }));

  const saveProfile = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) {
      setProfileError({ message: 'Revisa tu nombre.', fields: { name: 'Mínimo 2 caracteres.' } });
      return;
    }
    setSaving(true);
    setProfileError(null);
    try {
      const payload = {
        name: form.name.trim(),
        nickname: form.nickname.trim() || null,
        position: form.position,
        secondary_position: form.secondary_position || null,
        dominant_foot: form.dominant_foot,
        skill_level: form.skill_level,
        birthdate: form.birthdate || null,
        height_cm: form.height_cm === '' ? null : Number(form.height_cm),
        weight_kg: form.weight_kg === '' ? null : Number(form.weight_kg),
        preferred_number: form.preferred_number === '' ? null : Number(form.preferred_number),
        city: form.city.trim() || null,
        availability: form.availability.trim() || null,
        looking_for_team: form.looking_for_team ? 1 : 0,
        bio: form.bio.trim() || null,
        avatar_color: form.avatar_color,
      };
      const result = await authApi.updateProfile(payload);
      updateLocalUser(result.user, result.stats);
      toast.success('Perfil actualizado. Tu ficha deportiva ya refleja los cambios.');
    } catch (err) {
      setProfileError(err);
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    if (passwordForm.new_password !== passwordForm.confirm) {
      setPasswordError({ message: 'La confirmación no coincide.', fields: { confirm: 'Las contraseñas deben ser iguales.' } });
      return;
    }
    if (passwordForm.new_password.length < 8 || !/[A-Za-z]/.test(passwordForm.new_password) || !/\d/.test(passwordForm.new_password)) {
      setPasswordError({
        message: 'La nueva contraseña no cumple los requisitos.',
        fields: { new_password: 'Mínimo 8 caracteres, una letra y un número.' },
      });
      return;
    }
    setPasswordSaving(true);
    setPasswordError(null);
    try {
      const result = await authApi.changePassword({
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });
      toast.success(result.message);
      setPasswordForm(EMPTY_PASSWORD);
    } catch (err) {
      setPasswordError(err);
    } finally {
      setPasswordSaving(false);
    }
  };

  const totalResults = Number(stats?.wins || 0) + Number(stats?.draws || 0) + Number(stats?.losses || 0);

  return (
    <div className="page profile-page">
      <PageHeader
        eyebrow="Mi cuenta"
        title="Mi perfil"
        subtitle="Estos datos alimentan tu ficha deportiva, el balanceo de equipos y la reputación que ven los demás."
        actions={(
          <div className="page-header__actions-row">
            <LinkButton to={`/app/players/${user.id}`} variant="secondary" icon="user">Ver mi ficha pública</LinkButton>
            <LinkButton to="/app/players" variant="ghost" icon="users">Jugadores</LinkButton>
          </div>
        )}
      />

      <Card className="profile-hero profile-hero--edit">
        <div className="profile-hero__identity">
          <Avatar name={user.name} color={form.avatar_color} size="xl" />
          <div>
            <h2>{user.name}</h2>
            <p>
              <Badge tone={user.role === 'admin' ? 'violet' : user.role === 'referee' ? 'amber' : 'lime'}>{roleLabel(user.role)}</Badge>
              <span className="profile-hero__dot" />
              {positionLabel(form.position)}
              <span className="profile-hero__dot" />
              {form.city || 'Ciudad sin definir'}
            </p>
            <p className="muted">Miembro desde {formatDate(user.created_at, { long: true })} · {user.email}</p>
          </div>
        </div>
        <div className="profile-hero__rating">
          <span className="eyebrow">Reputación</span>
          <strong>{formatRating(stats?.avg_rating)}</strong>
          <Stars value={Number(stats?.avg_rating) || 0} size={18} />
          <small>{stats?.ratings_count || 0} evaluaciones</small>
        </div>
      </Card>

      <section className="mini-stats">
        <StatTile icon="ball" label="Partidos jugados" value={stats?.matches_played || 0} hint={`${stats?.wins || 0} victorias`} />
        <StatTile icon="target" label="Goles" value={stats?.goals || 0} hint={`${stats?.assists || 0} asistencias`} tone="blue" />
        <StatTile icon="chart" label="Efectividad" value={`${stats?.matches_played ? Math.round((Number(stats.wins) / Number(stats.matches_played)) * 100) : 0}%`} hint={`${totalResults} resultados con equipo`} tone="violet" />
        <StatTile icon="star" label="Rating" value={formatRating(stats?.avg_rating)} hint={`${stats?.ratings_count || 0} evaluaciones`} tone="amber" />
      </section>

      <div className="profile-edit-grid">
        <div className="profile-edit-grid__main">
          <Card>
            <SectionHeader
              eyebrow="Datos deportivos"
              title="Editar perfil"
              subtitle="El nombre público se usa en partidos, clanes y evaluaciones."
            />
            {profileError ? <Alert tone="danger" title="No pudimos guardar tu perfil">{profileError.message}</Alert> : null}
            <form className="stack-form" onSubmit={saveProfile}>
              <div className="form-grid">
                <Input
                  label="Nombre público"
                  icon="user"
                  maxLength={80}
                  value={form.name}
                  error={fieldError(profileError, 'name')}
                  onChange={(event) => update({ name: event.target.value })}
                  required
                />
                <Input
                  label="Correo electrónico"
                  icon="mail"
                  value={user.email}
                  disabled
                  hint="El correo no se puede cambiar desde el perfil."
                />
                <Input
                  label="Apodo deportivo"
                  icon="user"
                  maxLength={40}
                  placeholder="Ej: El Mago"
                  value={form.nickname}
                  error={fieldError(profileError, 'nickname')}
                  onChange={(event) => update({ nickname: event.target.value })}
                  hint="Se muestra en tu ficha y en el buscador de jugadores."
                />
                <Select label="Posición principal" value={form.position} onChange={(event) => update({ position: event.target.value })}>
                  {POSITIONS.map((position) => <option key={position.value} value={position.value}>{position.label}</option>)}
                </Select>
                <Select label="Posición secundaria" value={form.secondary_position} onChange={(event) => update({ secondary_position: event.target.value })}>
                  <option value="">Sin posición secundaria</option>
                  {POSITIONS.map((position) => <option key={position.value} value={position.value}>{position.label}</option>)}
                </Select>
                <Select label="Pie dominante" value={form.dominant_foot} onChange={(event) => update({ dominant_foot: event.target.value })}>
                  {FEET.map((foot) => <option key={foot.value} value={foot.value}>{foot.label}</option>)}
                </Select>
                <Select label="Nivel de juego" value={form.skill_level} onChange={(event) => update({ skill_level: event.target.value })}>
                  {SKILL_LEVELS.map((level) => <option key={level.value} value={level.value}>{level.label}</option>)}
                </Select>
                <Input
                  label="Fecha de nacimiento"
                  type="date"
                  value={form.birthdate}
                  error={fieldError(profileError, 'birthdate')}
                  onChange={(event) => update({ birthdate: event.target.value })}
                />
                <Input
                  label="Ciudad"
                  icon="pin"
                  maxLength={80}
                  value={form.city}
                  error={fieldError(profileError, 'city')}
                  onChange={(event) => update({ city: event.target.value })}
                />
                <Input
                  label="Altura (cm)"
                  type="number"
                  min="100"
                  max="250"
                  value={form.height_cm}
                  error={fieldError(profileError, 'height_cm')}
                  onChange={(event) => update({ height_cm: event.target.value })}
                />
                <Input
                  label="Peso (kg)"
                  type="number"
                  min="30"
                  max="250"
                  step="0.1"
                  value={form.weight_kg}
                  error={fieldError(profileError, 'weight_kg')}
                  onChange={(event) => update({ weight_kg: event.target.value })}
                />
                <Input
                  label="Dorsal preferido"
                  type="number"
                  min="1"
                  max="99"
                  value={form.preferred_number}
                  error={fieldError(profileError, 'preferred_number')}
                  onChange={(event) => update({ preferred_number: event.target.value })}
                />
                <Input
                  label="Color de avatar"
                  type="color"
                  value={form.avatar_color}
                  error={fieldError(profileError, 'avatar_color')}
                  onChange={(event) => update({ avatar_color: event.target.value })}
                />
                <Input
                  label="Disponibilidad habitual"
                  className="field--full"
                  maxLength={120}
                  placeholder="Ej: Martes y jueves desde las 20:00, sábados por la mañana"
                  value={form.availability}
                  error={fieldError(profileError, 'availability')}
                  onChange={(event) => update({ availability: event.target.value })}
                  hint="Ayuda a que otros jugadores y clanes te encuentren."
                />
              </div>
              <Checkbox
                label="Estoy buscando equipo o clan"
                description="Tu ficha mostrará una señal visible para capitanes y líderes de clan."
                checked={form.looking_for_team}
                error={fieldError(profileError, 'looking_for_team')}
                onChange={(event) => update({ looking_for_team: event.target.checked })}
              />
              <Textarea
                label="Biografía deportiva"
                rows={4}
                maxLength={300}
                placeholder="Ej: Mediocampista de ida y vuelta. Juego los martes y jueves en Ñuñoa."
                value={form.bio}
                error={fieldError(profileError, 'bio')}
                onChange={(event) => update({ bio: event.target.value })}
              />
              <div className="form-actions">
                <span className="muted">Los cambios se guardan y actualizan tu ficha al instante.</span>
                <Button type="submit" variant="primary" icon="check" loading={saving}>Guardar perfil</Button>
              </div>
            </form>
          </Card>

          <Card>
            <SectionHeader
              eyebrow="Seguridad"
              title="Cambiar contraseña"
              subtitle="Tu contraseña se actualiza al instante y la sesión actual se mantiene activa."
            />
            {passwordError ? <Alert tone="danger" title="No pudimos cambiar la contraseña">{passwordError.message}</Alert> : null}
            <form className="stack-form" onSubmit={changePassword}>
              <div className="form-grid">
                <Input
                  label="Contraseña actual"
                  type="password"
                  icon="lock"
                  autoComplete="current-password"
                  value={passwordForm.current_password}
                  error={fieldError(passwordError, 'current_password')}
                  onChange={(event) => updatePassword({ current_password: event.target.value })}
                  required
                />
                <Input
                  label="Nueva contraseña"
                  type="password"
                  icon="key"
                  autoComplete="new-password"
                  value={passwordForm.new_password}
                  error={fieldError(passwordError, 'new_password')}
                  hint="Mínimo 8 caracteres, una letra y un número."
                  onChange={(event) => updatePassword({ new_password: event.target.value })}
                  required
                />
                <Input
                  label="Confirmar nueva contraseña"
                  type="password"
                  icon="key"
                  autoComplete="new-password"
                  value={passwordForm.confirm}
                  error={fieldError(passwordError, 'confirm')}
                  onChange={(event) => updatePassword({ confirm: event.target.value })}
                  required
                />
              </div>
              <div className="form-actions">
                <span className="muted">No compartas tu contraseña con nadie, ni siquiera con un administrador.</span>
                <Button type="submit" variant="secondary" icon="lock" loading={passwordSaving}>Actualizar contraseña</Button>
              </div>
            </form>
          </Card>
        </div>

        <aside className="profile-edit-grid__side">
          <Card>
            <SectionHeader eyebrow="Vista previa" title="Tu avatar" />
            <div className="avatar-preview">
              <Avatar name={form.name || user.name} color={form.avatar_color} size="xl" />
              <div>
                <strong>{form.nickname || form.name || user.name}</strong>
                <small>{positionLabel(form.position)}{form.secondary_position ? ` / ${positionLabel(form.secondary_position)}` : ''} · {form.city || 'Sin ciudad'}</small>
                <Badge tone={user.role === 'admin' ? 'violet' : user.role === 'referee' ? 'amber' : 'lime'}>{roleLabel(user.role)}</Badge>
                {form.looking_for_team ? <Badge tone="amber">Busca equipo</Badge> : null}
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeader eyebrow="Rendimiento" title="Distribución de resultados" />
            {totalResults === 0 ? (
              <p className="muted">Aún no acumulas resultados con equipos formados.</p>
            ) : (
              <div className="result-breakdown">
                <ProgressBar value={Number(stats?.wins || 0)} max={totalResults} label={`Victorias · ${stats?.wins || 0}`} />
                <ProgressBar value={Number(stats?.draws || 0)} max={totalResults} label={`Empates · ${stats?.draws || 0}`} tone="blue" />
                <ProgressBar value={Number(stats?.losses || 0)} max={totalResults} label={`Derrotas · ${stats?.losses || 0}`} tone="red" />
              </div>
            )}
          </Card>

          <Card>
            <SectionHeader eyebrow="Atajos" title="Sigue jugando" />
            <div className="stack stack--tight">
              <LinkButton to="/app/matches" variant="secondary" icon="ball">Buscar partido</LinkButton>
              <LinkButton to="/app/players" variant="ghost" icon="users">Explorar jugadores</LinkButton>
              <LinkButton to="/app/compare" variant="ghost" icon="swap">Comparar jugadores</LinkButton>
              <Link to={`/app/players/${user.id}`} className="inline-link">Ver mi ficha pública <Icon name="arrowRight" size={14} /></Link>
            </div>
          </Card>

          <Card className="profile-side-cta">
            <Icon name="shield" size={22} />
            <h3>Tu privacidad</h3>
            <p>Tu correo solo lo ven tú y los administradores. El resto de jugadores ve tu nombre, posición, ciudad y estadísticas deportivas.</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
