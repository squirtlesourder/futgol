import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button, ErrorState, LoadingState } from '../ui';
import { Logo } from './Logo';
import { roleLabel } from '../../utils/format';

export function ProtectedRoute({ children, roles }) {
  const { user, loading, bootError, refresh } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="boot-screen">
        <Logo />
        <LoadingState label="Preparando tu vestuario…" />
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="boot-screen">
        <Logo />
        <ErrorState
          error={bootError}
          title="No pudimos comprobar tu sesión"
          onRetry={refresh}
        />
        <Button variant="ghost" onClick={() => window.location.reload()}>Recargar la página</Button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="app-content">
        <div className="forbidden panel">
          <span className="forbidden__icon">403</span>
          <h1>Esta cancha no está disponible para tu rol</h1>
          <p>Tu cuenta es <strong>{roleLabel(user.role)}</strong>. Esta sección es exclusiva del rol administrador. Si crees que es un error, contacta al administrador de CHIEKURO.</p>
          <Button variant="primary" onClick={() => window.history.back()}>Volver atrás</Button>
        </div>
      </div>
    );
  }

  return children;
}

export function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="boot-screen">
        <Logo />
        <LoadingState label="Cargando…" />
      </div>
    );
  }
  if (user) return <Navigate to="/app" replace />;
  return children;
}
