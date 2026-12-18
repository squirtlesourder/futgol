import { Link } from 'react-router-dom';
import { LinkButton } from '../components/ui';
import { Logo } from '../components/layout/Logo';

export function NotFound() {
  return (
    <div className="notfound">
      <Logo to="/" />
      <span className="notfound__code">404</span>
      <h1>Ese balón salió de la cancha</h1>
      <p>La página que buscas no existe o cambió de dirección.</p>
      <div className="notfound__actions">
        <LinkButton to="/app" variant="primary" icon="home">Volver al panel</LinkButton>
        <Link to="/" className="btn btn--ghost btn--md"><span>Ir al inicio</span></Link>
      </div>
    </div>
  );
}
