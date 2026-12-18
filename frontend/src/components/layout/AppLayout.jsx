import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Avatar, Badge, Button, Icon } from '../ui';
import { Logo } from './Logo';
import { AssistantDock } from './AssistantDock';
import { roleLabel, roleTone } from '../../utils/format';

/* -------------------------------------------------------------------------
 * Navegación por rol
 * Cada rol ve una entrada distinta, con su propio lenguaje y prioridades:
 * el jugador compite, el árbitro valida y el administrador gobierna.
 * ---------------------------------------------------------------------- */

const PLAYER_NAV = [
  {
    label: 'Juego',
    items: [
      { to: '/app', label: 'Inicio', icon: 'home', end: true },
      { to: '/app/matches', label: 'Partidos', icon: 'ball' },
      { to: '/app/players', label: 'Jugadores', icon: 'users' },
      { to: '/app/tournaments', label: 'Torneos', icon: 'trophy' },
      { to: '/app/clans', label: 'Clanes', icon: 'shield' },
    ],
  },
  {
    label: 'Mi cuenta',
    items: [{ to: '/app/profile', label: 'Mi perfil', icon: 'user' }],
  },
];

const REFEREE_NAV = [
  {
    label: 'Cabina arbitral',
    items: [
      { to: '/app', label: 'Mi cabina', icon: 'whistle', end: true },
      { to: '/app/matches', search: 'scope=referee', label: 'Partidos asignados', icon: 'calendar' },
      { to: '/app/qr', label: 'Validar QR', icon: 'qr' },
    ],
  },
  {
    label: 'Comunidad',
    items: [
      { to: '/app/matches', label: 'Calendario general', icon: 'ball' },
      { to: '/app/players', label: 'Jugadores', icon: 'users' },
      { to: '/app/tournaments', label: 'Torneos', icon: 'trophy' },
      { to: '/app/clans', label: 'Clanes', icon: 'shield' },
    ],
  },
  {
    label: 'Mi cuenta',
    items: [{ to: '/app/profile', label: 'Mi perfil', icon: 'user' }],
  },
];

const ADMIN_NAV = [
  {
    label: 'Gobierno',
    items: [
      { to: '/app', label: 'Centro de control', icon: 'home', end: true },
      { to: '/app/admin', label: 'Administración', icon: 'settings' },
      { to: '/app/qr', label: 'Validar QR', icon: 'qr' },
    ],
  },
  {
    label: 'Operación',
    items: [
      { to: '/app/matches', label: 'Partidos', icon: 'ball' },
      { to: '/app/players', label: 'Jugadores', icon: 'users' },
      { to: '/app/tournaments', label: 'Torneos', icon: 'trophy' },
      { to: '/app/clans', label: 'Clanes', icon: 'shield' },
    ],
  },
  {
    label: 'Mi cuenta',
    items: [{ to: '/app/profile', label: 'Mi perfil', icon: 'user' }],
  },
];

const NAV_BY_ROLE = { player: PLAYER_NAV, referee: REFEREE_NAV, admin: ADMIN_NAV };

const SIDEBAR_CARD = {
  player: {
    icon: 'ball',
    title: 'Temporada 2026',
    text: 'Comunidad activa. Cada partido suma a tu historial deportivo.',
    to: '/app/matches/new',
    cta: 'Crear partido',
  },
  referee: {
    icon: 'whistle',
    title: 'Planilla arbitral',
    text: 'Valida la asistencia por QR y revisa los eventos pendientes del partido.',
    to: '/app/qr',
    cta: 'Abrir validador QR',
  },
  admin: {
    icon: 'settings',
    title: 'Control de plataforma',
    text: 'Roles, cuentas y auditoría. Cada acción sensible queda registrada.',
    to: '/app/admin',
    cta: 'Ir a administración',
  },
};

function isItemActive(location, item) {
  const samePath = item.end
    ? location.pathname === item.to
    : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);

  if (!samePath) return false;
  if (item.search) return location.search.includes(item.search);
  // Evita marcar "Calendario general" cuando se está en la vista filtrada.
  if (location.pathname === '/app/matches' && location.search.includes('scope=referee')) return false;
  return true;
}

function NavItem({ item, onNavigate }) {
  const location = useLocation();
  const active = isItemActive(location, item);
  const target = item.search ? `${item.to}?${item.search}` : item.to;

  return (
    <Link
      to={target}
      className={`side-nav__link ${active ? 'side-nav__link--active' : ''}`}
      onClick={onNavigate}
    >
      <Icon name={item.icon} size={19} />
      <span>{item.label}</span>
      {item.badge ? <span className="side-nav__badge">{item.badge}</span> : null}
    </Link>
  );
}

export function AppLayout() {
  const { user, roleProfile, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const role = user?.role || 'player';
  const tone = roleTone(role);
  const groups = NAV_BY_ROLE[role] || PLAYER_NAV;
  const card = SIDEBAR_CARD[role] || SIDEBAR_CARD.player;
  const flatNav = groups.flatMap((group) => group.items);
  const mobileNav = flatNav.filter((item) => !item.search).slice(0, 5);

  useEffect(() => {
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname, location.search]);

  useEffect(() => {
    document.body.classList.toggle('drawer-open', drawerOpen);
    return () => document.body.classList.remove('drawer-open');
  }, [drawerOpen]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.success('Sesión cerrada.');
      navigate('/login', { replace: true });
    } catch {
      toast.error('No pudimos cerrar la sesión. Inténtalo otra vez.');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className={`app-shell app-shell--role-${role}`} data-role={role}>
      <aside className={`sidebar sidebar--${tone} ${drawerOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar__top">
          <Logo to="/app" />
          <button type="button" className="sidebar__close" onClick={() => setDrawerOpen(false)} aria-label="Cerrar menú">
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className={`role-identity role-identity--${tone}`}>
          <span className="role-identity__icon"><Icon name={roleProfile?.icon || (role === 'admin' ? 'settings' : role === 'referee' ? 'whistle' : 'ball')} size={18} /></span>
          <span className="role-identity__copy">
            <strong>{roleProfile?.label || roleLabel(role)}</strong>
            <small>{roleProfile?.tagline || 'Sesión activa en Futgool.'}</small>
          </span>
        </div>

        <nav className="side-nav" aria-label="Navegación principal">
          {groups.map((group) => (
            <div className="side-nav__group" key={group.label}>
              <span className="side-nav__label">{group.label}</span>
              {group.items.map((item) => (
                <NavItem key={`${item.to}${item.search || ''}`} item={item} onNavigate={() => setDrawerOpen(false)} />
              ))}
            </div>
          ))}
        </nav>

        <div className={`sidebar__card sidebar__card--${tone}`}>
          <div className="sidebar__card-head">
            <Icon name={card.icon} size={15} />
            <span>{card.title}</span>
          </div>
          <p>{card.text}</p>
          <Link to={card.to} className="sidebar__card-link" onClick={() => setDrawerOpen(false)}>
            {card.cta} <Icon name="arrowRight" size={15} />
          </Link>
        </div>

        <div className="sidebar__user">
          <Link to="/app/profile" className="sidebar__user-main" onClick={() => setDrawerOpen(false)}>
            <Avatar name={user?.name} color={user?.profile?.avatar_color} size="sm" />
            <span>
              <strong>{user?.name}</strong>
              <small className={`role-inline role-inline--${tone}`}>{roleProfile?.label || roleLabel(role)}</small>
            </span>
          </Link>
          <button type="button" className="icon-btn" onClick={handleLogout} disabled={loggingOut} aria-label="Cerrar sesión" title="Cerrar sesión">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>

      {drawerOpen ? <button type="button" className="sidebar-backdrop" onClick={() => setDrawerOpen(false)} aria-label="Cerrar menú" /> : null}

      <div className="app-main">
        <header className="mobile-topbar">
          <button type="button" className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label="Abrir menú">
            <Icon name="menu" size={22} />
          </button>
          <Logo to="/app" compact />
          <Link to="/app/profile" className="mobile-topbar__avatar" aria-label="Mi perfil">
            <Avatar name={user?.name} color={user?.profile?.avatar_color} size="xs" />
          </Link>
        </header>

        <main className="app-content">
          <Outlet />
        </main>

        <nav className="bottom-nav" aria-label="Navegación móvil">
          {mobileNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`}
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <AssistantDock />
    </div>
  );
}

export function RoleGate({ roles, capability, children, fallback = null }) {
  const { user, can } = useAuth();
  if (roles && !roles.includes(user?.role)) return fallback;
  if (capability && !can(capability)) return fallback;
  return children;
}

export function RoleBadge({ role }) {
  return <Badge tone={roleTone(role)} dot>{roleLabel(role)}</Badge>;
}

export function QuickActionCard({ to, icon, title, text, tone = 'lime' }) {
  return (
    <Link to={to} className={`quick-action quick-action--${tone}`}>
      <span className="quick-action__icon"><Icon name={icon} size={21} /></span>
      <span className="quick-action__copy">
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
      <Icon name="arrowRight" size={18} className="quick-action__arrow" />
    </Link>
  );
}

export function LoginGate({ children }) {
  return children;
}

export { Button };
