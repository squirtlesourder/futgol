const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const ACCESS_KEY = 'futgool.access_token';
const REFRESH_KEY = 'futgool.refresh_token';

export class ApiError extends Error {
  constructor(message, status = 0, code = 'UNKNOWN', fields = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields || {};
  }
}

/* -------------------------------------------------------------------------
 * Persistencia de tokens
 * El access token es corto (30 min); el refresh token es opaco y rota en
 * cada uso. Se guardan en localStorage para mantener la sesión entre visitas.
 * ---------------------------------------------------------------------- */

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getAccessToken() {
  return storage()?.getItem(ACCESS_KEY) || null;
}

export function getRefreshToken() {
  return storage()?.getItem(REFRESH_KEY) || null;
}

export function saveTokens(payload) {
  const store = storage();
  if (!store || !payload) return;
  if (payload.access_token) store.setItem(ACCESS_KEY, payload.access_token);
  if (payload.refresh_token) store.setItem(REFRESH_KEY, payload.refresh_token);
}

export function clearTokens() {
  const store = storage();
  if (!store) return;
  store.removeItem(ACCESS_KEY);
  store.removeItem(REFRESH_KEY);
}

export function hasSession() {
  return Boolean(getAccessToken() || getRefreshToken());
}

/* -------------------------------------------------------------------------
 * Renovación silenciosa
 * Todas las peticiones concurrentes comparten la misma promesa de refresh
 * para no gastar el refresh token (que es de un solo uso) más de una vez.
 * ---------------------------------------------------------------------- */

let refreshPromise = null;

export function refreshSession() {
  if (refreshPromise) return refreshPromise;

  const refreshToken = getRefreshToken();
  if (!refreshToken) return Promise.resolve(false);

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'omit',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      const payload = await parseResponse(response);
      if (!response.ok || !payload?.success) return false;
      saveTokens(payload.data);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function parseResponse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('El servidor devolvió una respuesta inesperada.', response.status, 'BAD_RESPONSE');
  }
}

function notifySessionExpired() {
  clearTokens();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('futgool:session-expired'));
  }
}

/* -------------------------------------------------------------------------
 * Petición autenticada
 * - Adjunta Authorization: Bearer <access token>.
 * - Ante un 401 renueva el par de tokens y reintenta una sola vez.
 * - Si el refresh también falla, limpia la sesión y avisa a AuthContext.
 * ---------------------------------------------------------------------- */

export async function request(path, { method = 'GET', body, retry = true, auth = true } = {}) {
  const upper = method.toUpperCase();
  const headers = { Accept: 'application/json' };

  if (auth) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: upper,
      credentials: 'omit',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'No se pudo conectar con la API. Verifica tu conexión e inténtalo de nuevo.',
      0,
      'NETWORK_ERROR',
    );
  }

  const payload = await parseResponse(response);

  if (auth && response.status === 401 && retry) {
    const renewed = await refreshSession();
    if (renewed) {
      return request(path, { method, body, retry: false, auth });
    }
    notifySessionExpired();
  }

  if (!response.ok || payload?.success === false) {
    throw new ApiError(
      payload?.error?.message || 'Ocurrió un error al procesar la solicitud.',
      response.status,
      payload?.error?.code || 'REQUEST_ERROR',
      payload?.error?.fields || {},
    );
  }

  return payload?.data ?? null;
}

export const api = {
  get: (path, options) => request(path, options),
  post: (path, body = {}, options) => request(path, { method: 'POST', body, ...options }),
  put: (path, body = {}, options) => request(path, { method: 'PUT', body, ...options }),
  delete: (path, body, options) => request(path, { method: 'DELETE', body, ...options }),
};
