import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminApi } from '../api';
import { useApi, useDocumentTitle, useDebounced } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { formatDateTime, positionLabel, roleLabel, statusLabel, statusTone, timeAgo } from '../utils/format';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  LoadingState,
  PageHeader,
  Pagination,
  SearchInput,
  SectionHeader,
  Select,
  StatTile,
  Tabs,
} from '../components/ui';

const ROLE_OPTIONS = [
  { value: 'player', label: 'Jugador' },
  { value: 'referee', label: 'Árbitro' },
  { value: 'admin', label: 'Administrador' },
];

const VALID_TABS = ['overview', 'users', 'audit', 'qr'];

const AUDIT_LABEL = {
  'auth.login': 'Inicio de sesión',
  'auth.logout': 'Cierre de sesión',
  'auth.register': 'Registro de cuenta',
  'profile.updated': 'Perfil actualizado',
  'profile.password_changed': 'Contraseña cambiada',
  'match.created': 'Partido creado',
  'match.updated': 'Partido actualizado',
  'match.finalized': 'Partido finalizado',
  'match.cancelled': 'Partido cancelado',
  'match.attendance': 'Asistencia manual',
  'match.teams_balanced': 'Equipos balanceados',
  'match.event_added': 'Evento registrado',
  'match.event_validated': 'Evento validado',
  'match.event_rejected': 'Evento rechazado',
  'tournament.created': 'Torneo creado',
  'tournament.updated': 'Torneo actualizado',
  'tournament.team_added': 'Equipo de torneo',
  'tournament.fixture_generated': 'Fixture generado',
  'clan.created': 'Clan creado',
  'clan.joined': 'Ingreso a clan',
  'clan.post_created': 'Publicación de clan',
  'clan.challenge_created': 'Desafío creado',
  'clan.challenge_accepted': 'Desafío aceptado',
  'qr.generated': 'QR generado',
  'qr.validated': 'QR validado',
  'qr.revoked': 'QR revocado',
  'admin.role_changed': 'Rol cambiado',
  'admin.user_activated': 'Cuenta activada',
  'admin.user_deactivated': 'Cuenta desactivada',
};

export function Admin() {
  useDocumentTitle('Administración');
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [tab, setTabState] = useState(VALID_TABS.includes(requestedTab) ? requestedTab : 'overview');

  useEffect(() => {
    const next = VALID_TABS.includes(requestedTab) ? requestedTab : 'overview';
    setTabState(next);
  }, [requestedTab]);

  const setTab = useCallback(
    (next) => {
      setTabState(next);
      const params = new URLSearchParams(searchParams);
      params.set('tab', next);
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search);
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const [roleBusy, setRoleBusy] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  useEffect(() => { setUserPage(1); }, [debouncedSearch, role]);

  // Las pestañas cargan sus datos solo cuando se abren. El resumen siempre
  // necesita las métricas, pero usuarios y auditoría no deben pedirse al entrar.
  const statsApi = useApi(() => adminApi.stats(), []);
  const usersApi = useApi(
    () => adminApi.users({ search: debouncedSearch, role, page: userPage }),
    [debouncedSearch, role, userPage],
    { enabled: tab === 'users' },
  );
  const auditApi = useApi(() => adminApi.audit({ page }), [page], { enabled: tab === 'audit' });

  const stats = statsApi.data || {};
  const users = usersApi.data?.items || [];
  const usersPagination = usersApi.data?.pagination || { page: 1, pages: 1, total: 0 };
  const audit = auditApi.data?.items || [];
  const pagination = auditApi.data?.pagination || { page: 1, pages: 1, total: 0 };
  const qrValidations = stats.qr_validations || [];
  const recentAudit = stats.audit || [];

  const refreshCurrent = () => {
    statsApi.reload();
    if (tab === 'users') usersApi.reload();
    if (tab === 'audit') auditApi.reload();
  };

  const changeRole = async (targetUser, nextRole) => {
    if (nextRole === targetUser.role) return;
    setRoleBusy(targetUser.id);
    try {
      const result = await adminApi.updateRole(targetUser.id, nextRole);
      toast.success(result.message);
      await Promise.all([usersApi.reload(), statsApi.reload()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRoleBusy(null);
    }
  };

  const confirmToggle = async () => {
    setToggleBusy(true);
    try {
      const result = await adminApi.toggleActive(toggleTarget.id);
      toast.success(result.message);
      setToggleTarget(null);
      await Promise.all([usersApi.reload(), statsApi.reload()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setToggleBusy(false);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Resumen', icon: 'chart' },
    { id: 'users', label: 'Usuarios', icon: 'users', count: stats.users },
    { id: 'audit', label: 'Auditoría', icon: 'list' },
    { id: 'qr', label: 'Validaciones QR', icon: 'qr', count: qrValidations.length },
  ];

  return (
    <div className="page admin-page">
      <PageHeader
        eyebrow="Administración"
        title="Control de la comunidad"
        subtitle="Usuarios, roles, actividad sensible y trazabilidad de validaciones. Solo visible para administradores."
        actions={(
          <Button variant="secondary" icon="refresh" loading={statsApi.loading} onClick={refreshCurrent}>
            Actualizar
          </Button>
        )}
      />

      <section className="mini-stats admin-stats">
        <StatTile icon="users" label="Usuarios" value={stats.users ?? '—'} hint={`${stats.players ?? 0} jugadores · ${stats.referees ?? 0} árbitros`} />
        <StatTile icon="ball" label="Partidos" value={stats.matches ?? '—'} hint={`${stats.finished_matches ?? 0} finalizados`} tone="blue" />
        <StatTile icon="trophy" label="Torneos" value={stats.tournaments ?? '—'} hint={`${stats.clans ?? 0} clanes activos`} tone="violet" />
        <StatTile icon="star" label="Evaluaciones" value={stats.ratings ?? '—'} hint="Calificaciones registradas" tone="amber" />
        <StatTile icon="alert" label="Eventos pendientes" value={stats.pending_events ?? '—'} hint="Requieren validación arbitral" tone={Number(stats.pending_events) > 0 ? 'red' : 'lime'} />
        <StatTile icon="qr" label="QR activos" value={stats.active_qr ?? '—'} hint="Códigos aún válidos" tone="lime" />
      </section>

      {statsApi.error ? <ErrorState error={statsApi.error} onRetry={statsApi.reload} title="No pudimos cargar las métricas" /> : null}

      <Tabs tabs={tabs} active={tab} onChange={setTab} className="admin-page__tabs" />

      {tab === 'overview' ? (
        <div className="admin-grid">
          <Card>
            <SectionHeader eyebrow="Actividad" title="Últimos movimientos" subtitle="Los 12 eventos más recientes del registro de auditoría." action={<Button size="sm" variant="ghost" onClick={() => setTab('audit')}>Ver todo</Button>} />
            {statsApi.loading ? <LoadingState compact label="Cargando actividad…" /> : null}
            {!statsApi.loading && recentAudit.length === 0 ? (
              <EmptyState icon="list" title="Sin movimientos" text="La auditoría se llena con las acciones de la comunidad." className="empty-state--inline" />
            ) : (
              <ul className="audit-list audit-list--compact">
                {recentAudit.map((row) => (
                  <li key={row.id}>
                    <span className="audit-list__icon"><Icon name="spark" size={15} /></span>
                    <span className="audit-list__copy">
                      <strong>{AUDIT_LABEL[row.action] || row.action}</strong>
                      <small>{row.entity_type}{row.entity_id ? ` #${row.entity_id}` : ''} · {row.user_name || 'Sistema'}</small>
                    </span>
                    <span className="audit-list__time" title={formatDateTime(row.created_at)}>{timeAgo(row.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionHeader eyebrow="QR" title="Validaciones recientes" subtitle="Resultado de los últimos escaneos de asistencia." action={<Button size="sm" variant="ghost" onClick={() => setTab('qr')}>Ver detalle</Button>} />
            {qrValidations.length === 0 ? (
              <EmptyState icon="qr" title="Sin validaciones" text="Cuando se escanee un QR aparecerá aquí." className="empty-state--inline" />
            ) : (
              <ul className="qr-audit-list">
                {qrValidations.slice(0, 6).map((row) => (
                  <li key={row.id}>
                    <Badge tone={statusTone(row.result === 'success' ? 'validated' : row.result === 'forbidden' || row.result === 'invalid' ? 'rejected' : 'pending')}>
                      {row.result === 'success' ? 'Válido' : row.result === 'already_used' ? 'Reutilizado' : row.result === 'expired' ? 'Expirado' : row.result === 'forbidden' ? 'Sin permiso' : row.result}
                    </Badge>
                    <span className="qr-audit-list__copy">
                      <strong>{row.title || 'Partido'}</strong>
                      <small>{row.team_name || 'Equipo'} · por {row.validated_by_name}</small>
                    </span>
                    <span className="audit-list__time" title={formatDateTime(row.created_at)}>{timeAgo(row.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="admin-grid__wide">
            <SectionHeader eyebrow="Comunidad" title="Compromisos de la comunidad" />
            <div className="policy-grid">
              <div><Icon name="whistle" size={18} /><strong>Arbitraje validado</strong><small>Los goles, tarjetas y asistencias los confirma el árbitro del partido.</small></div>
              <div><Icon name="star" size={18} /><strong>Evaluaciones honestas</strong><small>Cada jugador recibe notas de 1 a 5 estrellas y comentarios después de jugar.</small></div>
              <div><Icon name="qr" size={18} /><strong>Asistencia verificada</strong><small>Cada equipo confirma su presencia con un código QR de un solo uso.</small></div>
              <div><Icon name="users" size={18} /><strong>Roles claros</strong><small>Jugador, árbitro y administrador tienen acciones y responsabilidades propias.</small></div>
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'users' ? (
        <Card>
          <SectionHeader
            eyebrow="Cuentas"
            title="Gestión de usuarios"
            subtitle="Cambia roles o desactiva cuentas. No puedes modificar tu propio rol ni desactivarte."
          />
          <div className="admin-toolbar">
            <SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre o correo…" />
            <Select label="Filtrar por rol" value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="">Todos los roles</option>
              {ROLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </div>

          {usersApi.loading ? <LoadingState label="Cargando usuarios…" /> : null}
          {usersApi.error ? <ErrorState error={usersApi.error} onRetry={usersApi.reload} title="No pudimos cargar los usuarios" /> : null}

          {!usersApi.loading && !usersApi.error && users.length === 0 ? (
            <EmptyState icon="users" title="Sin resultados" text="Ajusta la búsqueda o el filtro de rol." className="empty-state--inline" />
          ) : null}

          {users.length > 0 ? (
            <>
              <div className="table-wrap">
                <table className="data-table admin-users-table">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Rol</th>
                    <th>Actividad</th>
                    <th>Estado</th>
                    <th>Último acceso</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className="admin-user">
                          <Avatar name={row.name} color={row.avatar_color} size="xs" />
                          <span>
                            <strong>{row.name}</strong>
                            <small>{row.email}</small>
                          </span>
                        </span>
                      </td>
                      <td>
                        <Select
                          className="select--inline"
                          value={row.role}
                          onChange={(event) => changeRole(row, event.target.value)}
                          disabled={roleBusy === row.id}
                          aria-label={`Rol de ${row.name}`}
                        >
                          {ROLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </Select>
                      </td>
                      <td>
                        <span className="admin-user__activity">
                          {row.matches_played} PJ · {row.goals} goles · {Number(row.avg_rating || 0).toFixed(2)} ★
                          <small>{positionLabel(row.position)}</small>
                        </span>
                      </td>
                      <td>
                        <Badge tone={Number(row.is_active) ? 'lime' : 'red'} dot>{Number(row.is_active) ? 'Activa' : 'Inactiva'}</Badge>
                      </td>
                      <td>{row.last_login_at ? formatDateTime(row.last_login_at) : 'Nunca'}</td>
                      <td>
                        <Button size="xs" variant={Number(row.is_active) ? 'danger' : 'secondary'} icon={Number(row.is_active) ? 'close' : 'check'} onClick={() => setToggleTarget(row)}>
                          {Number(row.is_active) ? 'Desactivar' : 'Activar'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
              {usersPagination.pages > 1 ? (
                <Pagination page={usersPagination.page} pages={usersPagination.pages} onChange={setUserPage} />
              ) : null}
            </>
          ) : null}
        </Card>
      ) : null}

      {tab === 'audit' ? (
        <Card>
          <SectionHeader
            eyebrow="Trazabilidad"
            title="Registro de auditoría"
            subtitle={`${pagination.total} eventos registrados. Cada mutación sensible deja usuario, entidad y fecha.`}
            action={<Button size="sm" variant="secondary" icon="refresh" loading={auditApi.loading} onClick={auditApi.reload}>Actualizar</Button>}
          />
          {auditApi.loading ? <LoadingState label="Cargando auditoría…" /> : null}
          {auditApi.error ? <ErrorState error={auditApi.error} onRetry={auditApi.reload} title="No pudimos cargar la auditoría" /> : null}
          {!auditApi.loading && !auditApi.error && audit.length === 0 ? (
            <EmptyState icon="list" title="Sin eventos" text="El registro está vacío." className="empty-state--inline" />
          ) : null}
          {audit.length > 0 ? (
            <>
              <ul className="audit-list">
                {audit.map((row) => (
                  <li key={row.id}>
                    <span className="audit-list__id">#{row.id}</span>
                    <span className="audit-list__copy">
                      <strong>{AUDIT_LABEL[row.action] || row.action}</strong>
                      <small>
                        {row.entity_type}{row.entity_id ? ` #${row.entity_id}` : ''}
                        {row.user_name ? ` · ${row.user_name}` : ' · Sistema'}
                        {row.ip_address ? ` · ${row.ip_address}` : ''}
                      </small>
                      {row.metadata ? <code className="audit-list__meta">{String(row.metadata).slice(0, 140)}</code> : null}
                    </span>
                    <span className="audit-list__time">{formatDateTime(row.created_at)}</span>
                  </li>
                ))}
              </ul>
              <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />
            </>
          ) : null}
        </Card>
      ) : null}

      {tab === 'qr' ? (
        <Card>
          <SectionHeader
            eyebrow="Asistencia"
            title="Historial de validaciones QR"
            subtitle="Los últimos escaneos con su resultado. Los intentos inválidos también quedan registrados."
          />
          <Alert tone="info">
            El historial completo vive en <code>qr_validations</code>. Aquí se muestran las últimas validaciones para revisar intentos reutilizados, expirados o sin permiso.
          </Alert>
          {qrValidations.length === 0 ? (
            <EmptyState icon="qr" title="Sin validaciones registradas" text="Cuando el árbitro valide un QR aparecerá aquí." className="empty-state--inline" />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Resultado</th>
                    <th>Partido</th>
                    <th>Equipo</th>
                    <th>Validado por</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {qrValidations.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <Badge tone={row.result === 'success' ? 'lime' : row.result === 'expired' ? 'amber' : 'red'}>
                          {row.result === 'success' ? 'Válido' : row.result}
                        </Badge>
                      </td>
                      <td>{row.title || '—'}</td>
                      <td>{row.team_name || '—'}</td>
                      <td>{row.validated_by_name}</td>
                      <td>{formatDateTime(row.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={confirmToggle}
        title={toggleTarget && Number(toggleTarget.is_active) ? '¿Desactivar cuenta?' : '¿Activar cuenta?'}
        text={toggleTarget
          ? Number(toggleTarget.is_active)
            ? `${toggleTarget.name} no podrá iniciar sesión hasta que la reactives. Sus datos y estadísticas se conservan.`
            : `${toggleTarget.name} podrá volver a iniciar sesión y participar en la comunidad.`
          : ''}
        confirmLabel={toggleTarget && Number(toggleTarget.is_active) ? 'Desactivar cuenta' : 'Activar cuenta'}
        tone={toggleTarget && Number(toggleTarget.is_active) ? 'danger' : 'primary'}
        loading={toggleBusy}
      />
    </div>
  );
}
