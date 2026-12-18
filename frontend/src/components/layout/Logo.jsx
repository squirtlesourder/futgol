import { Link } from 'react-router-dom';
import { Icon } from '../ui';

export function Logo({ to = '/', compact = false, className = '' }) {
  const content = (
    <>
      <span className="logo__mark" aria-hidden="true">
        <span className="logo__pitch" />
        <Icon name="ball" size={22} />
      </span>
      {!compact ? (
        <span className="logo__text">
          <strong>FUTGOOL</strong>
          <small>CHIEKURO</small>
        </span>
      ) : null}
    </>
  );
  if (!to) return <span className={`logo ${className}`}>{content}</span>;
  return (
    <Link to={to} className={`logo ${className}`} aria-label="Futgool, ir al inicio">
      {content}
    </Link>
  );
}
