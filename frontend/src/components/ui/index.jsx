import { forwardRef, useEffect, useId, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { cn } from '../../utils/ui';
import { initials } from '../../utils/format';

export { Icon };

export function buttonClass(variant = 'primary', size = 'md', extra = '') {
  return cn('btn', `btn--${variant}`, `btn--${size}`, extra);
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className = '',
  type = 'button',
  disabled,
  ...rest
}) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="btn__spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} /> : null}
      <span>{children}</span>
    </button>
  );
}

export function LinkButton({ to, children, variant = 'primary', size = 'md', icon, className = '', ...rest }) {
  return (
    <Link to={to} className={buttonClass(variant, size, className)} {...rest}>
      {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} /> : null}
      <span>{children}</span>
    </Link>
  );
}

export function Spinner({ size = 24, label = 'Cargando' }) {
  return (
    <span className="spinner" style={{ width: size, height: size }} role="status" aria-label={label}>
      <span className="spinner__ring" />
    </span>
  );
}

export function LoadingState({ label = 'Cargando información…', compact = false }) {
  return (
    <div className={cn('loading-state', compact && 'loading-state--compact')}>
      <Spinner size={compact ? 18 : 28} />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'No pudimos cargar esto' }) {
  return (
    <div className="error-state">
      <span className="error-state__icon"><Icon name="alert" size={24} /></span>
      <div>
        <h3>{title}</h3>
        <p>{error?.message || 'Ocurrió un error inesperado.'}</p>
      </div>
      {onRetry ? <Button variant="secondary" size="sm" icon="refresh" onClick={onRetry}>Reintentar</Button> : null}
    </div>
  );
}

export function EmptyState({ icon = 'ball', title, text, action, className = '' }) {
  return (
    <div className={cn('empty-state', className)}>
      <span className="empty-state__icon"><Icon name={icon} size={30} /></span>
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'neutral', dot = false, className = '' }) {
  return (
    <span className={cn('badge', `badge--${tone}`, className)}>
      {dot ? <span className="badge__dot" /> : null}
      {children}
    </span>
  );
}

export const Card = forwardRef(function Card({ children, className = '', as: Tag = 'div', ...rest }, ref) {
  return <Tag ref={ref} className={cn('card', className)} {...rest}>{children}</Tag>;
});

export function SectionHeader({ eyebrow, title, subtitle, action, className = '' }) {
  return (
    <div className={cn('section-header', className)}>
      <div>
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action ? <div className="section-header__action">{action}</div> : null}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions, children }) {
  return (
    <header className="page-header">
      <div className="page-header__copy">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
        {children}
      </div>
      {actions ? <div className="page-header__actions">{actions}</div> : null}
    </header>
  );
}

export function Avatar({ name = '', color = '#1FD18A', size = 'md', className = '', src = null }) {
  return (
    <span
      className={cn('avatar', `avatar--${size}`, className)}
      style={{ '--avatar-color': color || '#1FD18A' }}
      title={name}
    >
      {src ? <img src={src} alt={name} /> : <span>{initials(name)}</span>}
    </span>
  );
}

function FieldShell({ id, label, error, hint, required, children, className = '' }) {
  return (
    <div className={cn('field', error && 'field--error', className)}>
      {label ? (
        <label className="field__label" htmlFor={id}>
          {label} {required ? <span className="field__required">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <span className="field__error">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </div>
  );
}

export function Input({ label, error, hint, required, icon, className = '', id, ...rest }) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <FieldShell id={inputId} label={label} error={error} hint={hint} required={required} className={className}>
      <div className={cn('input-wrap', icon && 'input-wrap--icon', error && 'input-wrap--error')}>
        {icon ? <Icon name={icon} size={17} className="input-wrap__icon" /> : null}
        <input id={inputId} className="input" required={required} {...rest} />
      </div>
    </FieldShell>
  );
}

export function Textarea({ label, error, hint, required, className = '', id, rows = 4, ...rest }) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <FieldShell id={inputId} label={label} error={error} hint={hint} required={required} className={className}>
      <textarea id={inputId} className={cn('input', 'textarea')} rows={rows} required={required} {...rest} />
    </FieldShell>
  );
}

export function Select({ label, error, hint, required, className = '', id, children, ...rest }) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <FieldShell id={inputId} label={label} error={error} hint={hint} required={required} className={className}>
      <div className="select-wrap">
        <select id={inputId} className="input select" required={required} {...rest}>
          {children}
        </select>
        <Icon name="chevronDown" size={16} className="select-wrap__icon" />
      </div>
    </FieldShell>
  );
}

export function Checkbox({ label, description, error, className = '', id, ...rest }) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <label className={cn('checkbox', error && 'checkbox--error', className)} htmlFor={inputId}>
      <input id={inputId} type="checkbox" {...rest} />
      <span className="checkbox__box"><Icon name="check" size={13} /></span>
      <span className="checkbox__copy">
        <span className="checkbox__label">{label}</span>
        {description ? <span className="checkbox__desc">{description}</span> : null}
        {error ? <span className="field__error">{error}</span> : null}
      </span>
    </label>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Buscar…', className = '', ...rest }) {
  return (
    <div className={cn('search-input', className)}>
      <Icon name="search" size={17} />
      <input value={value} onChange={onChange} placeholder={placeholder} aria-label={placeholder} {...rest} />
      {value ? (
        <button type="button" className="search-input__clear" onClick={() => onChange({ target: { value: '' } })} aria-label="Limpiar búsqueda">
          <Icon name="close" size={14} />
        </button>
      ) : null}
    </div>
  );
}

export function StatTile({ icon, label, value, hint, tone = 'lime', className = '' }) {
  return (
    <div className={cn('stat-tile', `stat-tile--${tone}`, className)}>
      <div className="stat-tile__top">
        {icon ? <span className="stat-tile__icon"><Icon name={icon} size={18} /></span> : null}
        <span className="stat-tile__label">{label}</span>
      </div>
      <strong className="stat-tile__value">{value}</strong>
      {hint ? <span className="stat-tile__hint">{hint}</span> : null}
    </div>
  );
}

export function Stars({ value = 0, onChange = null, size = 18, className = '' }) {
  const rounded = Math.round(Number(value) || 0);
  if (!onChange) {
    return (
      <span className={cn('stars', className)} aria-label={`${Number(value) || 0} de 5 estrellas`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className={cn('stars__star', star <= rounded && 'stars__star--on')}>
            <Icon name="star" size={size} />
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className={cn('stars', 'stars--input', className)} role="radiogroup" aria-label="Calificación">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={cn('stars__star', star <= rounded && 'stars__star--on')}
          onClick={() => onChange(star)}
          aria-label={`${star} estrella${star === 1 ? '' : 's'}`}
          aria-checked={star === rounded}
          role="radio"
        >
          <Icon name="star" size={size} />
        </button>
      ))}
    </span>
  );
}

export function ProgressBar({ value = 0, max = 100, tone = 'lime', label, className = '' }) {
  const percent = Math.max(0, Math.min(100, (Number(value) / (Number(max) || 1)) * 100));
  return (
    <div className={cn('progress', className)}>
      {(label || percent) ? (
        <div className="progress__meta">
          <span>{label}</span>
          <span>{Math.round(percent)}%</span>
        </div>
      ) : null}
      <div className="progress__track">
        <div className={cn('progress__fill', `progress__fill--${tone}`)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function Tabs({ tabs, active, onChange, className = '' }) {
  return (
    <div className={cn('tabs', className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          className={cn('tabs__tab', active === tab.id && 'tabs__tab--active')}
          onClick={() => onChange(tab.id)}
        >
          {tab.icon ? <Icon name={tab.icon} size={16} /> : null}
          <span>{tab.label}</span>
          {tab.count !== undefined ? <span className="tabs__count">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page = 1, pages = 1, onChange, className = '', total = 0, perPage = 0 }) {
  if (pages <= 1) return null;
  const windowPages = useMemo(() => {
    const list = [];
    const start = Math.max(1, Math.min(page - 1, pages - 2));
    const end = Math.min(pages, start + 2);
    for (let current = start; current <= end; current += 1) list.push(current);
    return list;
  }, [page, pages]);
  const firstItem = total > 0 && perPage > 0 ? (page - 1) * perPage + 1 : 0;
  const lastItem = total > 0 && perPage > 0 ? Math.min(page * perPage, total) : 0;

  return (
    <nav className={cn('pagination', className)} aria-label="Paginación">
      {firstItem > 0 ? (
        <span className="pagination__summary">Mostrando {firstItem}–{lastItem} de {total}</span>
      ) : <span />}
      <div className="pagination__controls">
        <Button variant="ghost" size="sm" icon="arrowLeft" onClick={() => onChange(page - 1)} disabled={page <= 1}>
          Anterior
        </Button>
        <div className="pagination__pages">
          {windowPages.map((item) => (
            <button
              key={item}
              type="button"
              className={cn('pagination__page', item === page && 'pagination__page--active')}
              onClick={() => onChange(item)}
              aria-current={item === page ? 'page' : undefined}
            >
              {item}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={() => onChange(page + 1)} disabled={page >= pages}>
          Siguiente <Icon name="arrowRight" size={16} />
        </Button>
      </div>
    </nav>
  );
}

export function Alert({ tone = 'info', title, children, action, className = '' }) {
  const iconName = { info: 'info', success: 'check', warning: 'alert', danger: 'alert' }[tone] || 'info';
  return (
    <div className={cn('alert', `alert--${tone}`, className)} role="alert">
      <span className="alert__icon"><Icon name={iconName} size={18} /></span>
      <div className="alert__copy">
        {title ? <strong>{title}</strong> : null}
        {children ? <div>{children}</div> : null}
      </div>
      {action ? <div className="alert__action">{action}</div> : null}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', className = '', closeOnOverlay = true }) {
  const panelRef = useRef(null);
  const titleId = useId();
  // Mantener la referencia evita re-ejecutar el efecto de apertura en cada render
  // cuando el padre pasa una función onClose nueva (p. ej. una arrow inline).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    document.addEventListener('keydown', handleKey);
    const timer = setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const firstField = panel.querySelector(
        '.modal__body input:not([type="hidden"]):not([disabled]), .modal__body select:not([disabled]), .modal__body textarea:not([disabled]), .modal__body [href]',
      );
      if (firstField) {
        firstField.focus({ preventScroll: true });
      } else {
        panel.focus({ preventScroll: true });
      }
    }, 30);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      clearTimeout(timer);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="modal-overlay" onMouseDown={(event) => closeOnOverlay && event.target === event.currentTarget && onClose?.()}>
      <div
        className={cn('modal', `modal--${size}`, className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={panelRef}
      >
        <div className="modal__header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer ? <div className="modal__footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title = '¿Confirmas la acción?', text, confirmLabel = 'Confirmar', tone = 'danger', loading = false }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>Cancelar</Button>
          <Button variant={tone} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="muted">{text}</p>
    </Modal>
  );
}

export function Skeleton({ width, height = 16, className = '', rounded = true }) {
  return (
    <span
      className={cn('skeleton', rounded && 'skeleton--rounded', className)}
      style={{ width, height, display: 'block' }}
    />
  );
}

export function JsonDetails({ value, title = 'Detalle técnico' }) {
  if (!value) return null;
  return (
    <details className="json-details">
      <summary>{title}</summary>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}
