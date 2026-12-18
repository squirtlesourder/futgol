export const POSITIONS = [
  { value: 'portero', label: 'Portero' },
  { value: 'defensa', label: 'Defensa' },
  { value: 'mediocampista', label: 'Mediocampista' },
  { value: 'delantero', label: 'Delantero' },
  { value: 'polivalente', label: 'Polivalente' },
];

export const FEET = [
  { value: 'derecha', label: 'Derecha' },
  { value: 'izquierda', label: 'Izquierda' },
  { value: 'ambidiestro', label: 'Ambidiestro' },
];

export const EVENT_TYPES = [
  { value: 'goal', label: 'Gol' },
  { value: 'own_goal', label: 'Autogol' },
  { value: 'yellow_card', label: 'Tarjeta amarilla' },
  { value: 'red_card', label: 'Tarjeta roja' },
];

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function parseDate(value) {
  if (!value) return null;
  // La API emite "YYYY-MM-DD HH:mm:ss" y se interpreta como hora local, no UTC.
  const normalized = String(value).replace(' ', 'T');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value, { withYear = true, long = false } = {}) {
  const date = parseDate(value);
  if (!date) return 'Por definir';
  const day = date.getDate();
  const month = long ? MONTHS_LONG[date.getMonth()] : MONTHS[date.getMonth()];
  return `${day} ${month}${withYear ? ` ${date.getFullYear()}` : ''}`;
}

export function formatTime(value) {
  const date = parseDate(value);
  if (!date) return '--:--';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return 'Por definir';
  return `${formatDate(value, { withYear: true })} · ${formatTime(value)}`;
}

export function toInputDateTime(value) {
  const date = parseDate(value);
  if (!date) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromInputDateTime(value) {
  if (!value) return '';
  return `${value.replace('T', ' ')}:00`;
}

export function toInputDate(value) {
  const date = parseDate(value);
  if (!date) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function relativeDate(value) {
  const date = parseDate(value);
  if (!date) return '';
  const diff = date.getTime() - Date.now();
  const days = Math.round(diff / 86400000);
  if (Math.abs(days) < 1) {
    const hours = Math.round(diff / 3600000);
    if (Math.abs(hours) < 1) return 'Ahora';
    return hours > 0 ? `En ${hours} h` : `Hace ${Math.abs(hours)} h`;
  }
  if (days === 1) return 'Mañana';
  if (days === -1) return 'Ayer';
  if (days > 0 && days < 8) return `En ${days} días`;
  if (days < 0 && days > -8) return `Hace ${Math.abs(days)} días`;
  return formatDate(value);
}

export function timeAgo(value) {
  const date = parseDate(value);
  if (!date) return '';
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'Hace un momento';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `Hace ${days} d`;
  return formatDate(value);
}

export function positionLabel(value) {
  return POSITIONS.find((item) => item.value === value)?.label || 'Polivalente';
}

export function roleLabel(role) {
  return { player: 'Jugador', referee: 'Árbitro', admin: 'Administrador' }[role] || role;
}

export function roleTone(role) {
  return { player: 'lime', referee: 'blue', admin: 'violet' }[role] || 'lime';
}

export function statusLabel(status) {
  return {
    scheduled: 'Programado',
    in_progress: 'En juego',
    finished: 'Finalizado',
    cancelled: 'Cancelado',
    draft: 'Borrador',
    open: 'Inscripciones abiertas',
    pending: 'Pendiente',
    validated: 'Validado',
    rejected: 'Rechazado',
    accepted: 'Aceptado',
    completed: 'Completado',
    active: 'Activo',
    used: 'Utilizado',
    revoked: 'Revocado',
    expired: 'Expirado',
  }[status] || status;
}

export function statusTone(status) {
  return {
    scheduled: 'blue',
    in_progress: 'lime',
    finished: 'neutral',
    cancelled: 'red',
    draft: 'neutral',
    open: 'lime',
    pending: 'amber',
    validated: 'lime',
    rejected: 'red',
    accepted: 'lime',
    completed: 'blue',
    active: 'lime',
    used: 'neutral',
    revoked: 'red',
    expired: 'amber',
  }[status] || 'neutral';
}

export function formatRating(value, fallback = '—') {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return number.toFixed(2).replace(/\.00$/, '.0');
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function playerResult(match, slot) {
  if (match.home_score === null || match.away_score === null) return null;
  if (match.home_score === match.away_score) return 'draw';
  const homeWon = match.home_score > match.away_score;
  if (slot === 1) return homeWon ? 'win' : 'loss';
  if (slot === 2) return homeWon ? 'loss' : 'win';
  return null;
}

export function resultLabel(result) {
  return { win: 'Victoria', draw: 'Empate', loss: 'Derrota' }[result] || '—';
}

export function teamAverage(members = []) {
  const rated = members.filter((member) => Number(member.avg_rating) > 0);
  if (!rated.length) return 0;
  return rated.reduce((sum, member) => sum + Number(member.avg_rating), 0) / rated.length;
}

export function numberOr(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function buildQuery(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  });
  return search.toString();
}
