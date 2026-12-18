import { api } from './client';

const qs = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  });
  const text = search.toString();
  return text ? `?${text}` : '';
};

export const authApi = {
  me: () => api.get('/auth/me'),
  login: (email, password) => api.post('/auth/login', { email, password }, { auth: false }),
  register: (payload) => api.post('/auth/register', payload, { auth: false }),
  refresh: (refreshToken) => api.post('/auth/refresh', { refresh_token: refreshToken }, { auth: false }),
  logout: (refreshToken) => api.post('/auth/logout', { refresh_token: refreshToken || null }),
  updateProfile: (payload) => api.put('/auth/profile', payload),
  changePassword: (payload) => api.put('/auth/password', payload),
  permissions: () => api.get('/auth/permissions'),
  roles: () => api.get('/roles', { auth: false }),
};

export const dashboardApi = {
  get: () => api.get('/dashboard'),
  publicStats: () => api.get('/public/stats'),
};

export const matchApi = {
  list: (params) => api.get(`/matches${qs(params)}`),
  get: (id) => api.get(`/matches/${id}`),
  create: (payload) => api.post('/matches', payload),
  update: (id, payload) => api.put(`/matches/${id}`, payload),
  register: (id, payload = {}) => api.post(`/matches/${id}/register`, payload),
  unregister: (id) => api.delete(`/matches/${id}/register`),
  attendance: (id, payload) => api.post(`/matches/${id}/attendance`, payload),
  start: (id) => api.post(`/matches/${id}/start`, {}),
  finalize: (id, payload) => api.post(`/matches/${id}/finalize`, payload),
  cancel: (id, payload) => api.post(`/matches/${id}/cancel`, payload),
  balancePreview: (id, params) => api.get(`/matches/${id}/balance/preview${qs(params)}`),
  balanceApply: (id, payload) => api.post(`/matches/${id}/balance`, payload),
  manualTeams: (id, payload) => api.post(`/matches/${id}/teams/manual`, payload),
  addEvent: (id, payload) => api.post(`/matches/${id}/events`, payload),
  validateEvent: (id, eventId, status) => api.post(`/matches/${id}/events/${eventId}/validate`, { status }),
  deleteEvent: (id, eventId) => api.delete(`/matches/${id}/events/${eventId}`),
  ratings: (id) => api.get(`/matches/${id}/ratings`),
  saveRating: (id, payload) => api.post(`/matches/${id}/ratings`, payload),
  qrList: (id) => api.get(`/matches/${id}/qr`),
  qrGenerate: (id, teamId, force = false) => api.post(`/matches/${id}/qr`, { team_id: teamId, force }),
  qrRevoke: (id, qrId) => api.post(`/qr/${qrId}/revoke`, {}),
  validateQr: (token) => api.post('/qr/validate', { token }),
  referees: () => api.get('/referees'),
};

export const playerApi = {
  list: (params) => api.get(`/players${qs(params)}`),
  get: (id) => api.get(`/players/${id}`),
  compare: (id, otherId) => api.get(`/players/${id}/compare/${otherId}`),
};

export const tournamentApi = {
  list: (params) => api.get(`/tournaments${qs(params)}`),
  get: (id) => api.get(`/tournaments/${id}`),
  create: (payload) => api.post('/tournaments', payload),
  update: (id, payload) => api.put(`/tournaments/${id}`, payload),
  addTeam: (id, payload) => api.post(`/tournaments/${id}/teams`, payload),
  addMembers: (id, teamId, userIds) => api.post(`/tournaments/${id}/teams/${teamId}/members`, { user_ids: userIds }),
  removeMember: (id, teamId, userId) => api.delete(`/tournaments/${id}/teams/${teamId}/members/${userId}`),
  deleteTeam: (id, teamId) => api.delete(`/tournaments/${id}/teams/${teamId}`),
  generate: (id) => api.post(`/tournaments/${id}/generate`, {}),
};

export const clanApi = {
  list: (params) => api.get(`/clans${qs(params)}`),
  get: (id) => api.get(`/clans/${id}`),
  create: (payload) => api.post('/clans', payload),
  update: (id, payload) => api.put(`/clans/${id}`, payload),
  join: (id) => api.post(`/clans/${id}/join`, {}),
  leave: (id) => api.delete(`/clans/${id}/leave`),
  respondMember: (id, memberId, accept) => api.post(`/clans/${id}/members/${memberId}/respond`, { accept }),
  updateMemberRole: (id, memberId, role) => api.put(`/clans/${id}/members/${memberId}/role`, { role }),
  removeMember: (id, memberId) => api.delete(`/clans/${id}/members/${memberId}`),
  createPost: (id, content) => api.post(`/clans/${id}/posts`, { content }),
  deletePost: (id, postId) => api.delete(`/clans/${id}/posts/${postId}`),
  createChallenge: (payload) => api.post('/clans/challenges', payload),
  respondChallenge: (id, accept) => api.post(`/clans/challenges/${id}/respond`, { accept }),
};

export const assistantApi = {
  chat: (message, history = []) => api.post('/assistant/chat', { message, history }),
  status: () => api.get('/assistant/status'),
};

export const adminApi = {
  users: (params) => api.get(`/admin/users${qs(params)}`),
  stats: () => api.get('/admin/stats'),
  audit: (params) => api.get(`/admin/audit${qs(params)}`),
  updateRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  toggleActive: (id) => api.put(`/admin/users/${id}/active`, {}),
};
