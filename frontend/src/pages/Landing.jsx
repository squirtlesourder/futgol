import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { dashboardApi } from '../api';
import { Badge, Icon, LinkButton } from '../components/ui';
import { Logo } from '../components/layout/Logo';

const FEATURES = [
  {
    icon: 'ball',
    title: 'Partidos con cupo real',
    text: 'Crea partidos, controla inscripciones, lista de espera, asistencia y equipos desde un solo lugar.',
  },
  {
    icon: 'spark',
    title: 'Equipos balanceados',
    text: 'Algoritmo con rating ajustado, reparto de porteros y respaldo explicado cuando hay pocos datos.',
  },
  {
    icon: 'trophy',
    title: 'Torneos con fixture',
    text: 'Liga o eliminación directa, reglas propias, tabla de posiciones y cuadro que avanza solo.',
  },
  {
    icon: 'star',
    title: 'Reputación deportiva',
    text: 'Evaluaciones de 1 a 5 estrellas, comentarios, promedio, evolución e historial cara a cara.',
  },
  {
    icon: 'shield',
    title: 'Clanes y desafíos',
    text: 'Muro interno, roles, solicitudes y retos entre clanes que se convierten en partidos reales.',
  },
  {
    icon: 'qr',
    title: 'QR de un solo uso',
    text: 'Validación de asistencia por equipo con un código único y registro de cada intento.',
  },
];

const DEMO = [
  { role: 'Administrador', email: 'admin@futgool.cl', password: 'Admin123!', tone: 'violet' },
  { role: 'Árbitro', email: 'arbitro@futgool.cl', password: 'Arbitro123!', tone: 'amber' },
  { role: 'Jugador', email: 'jugador@futgool.cl', password: 'Jugador123!', tone: 'lime' },
];

export function Landing() {
  const { user } = useAuth();
  const { data: stats } = useApi(() => dashboardApi.publicStats(), []);
  const summary = stats || { players: 0, matches: 0, goals: 0, clans: 0, tournaments: 0 };

  return (
    <div className="landing">
      <header className="landing__nav">
        <Logo />
        <div className="landing__nav-actions">
          {user ? (
            <LinkButton to="/app" variant="primary" size="sm" icon="arrowRight">Ir a mi panel</LinkButton>
          ) : (
            <>
              <Link to="/login" className="landing__nav-link">Iniciar sesión</Link>
              <LinkButton to="/register" variant="primary" size="sm">Crear cuenta</LinkButton>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero__glow" aria-hidden="true" />
          <div className="hero__copy">
            <span className="hero__badge"><span className="pulse-dot" /> Comunidad futbolística</span>
            <h1>Tu fútbol,<br /><em>medido de verdad.</em></h1>
            <p>
              Futgool Player App reúne partidos, equipos balanceados, torneos, clanes y estadísticas reales.
              Cada partido suma a tu historial, tu reputación y tu próximo equipo.
            </p>
            <div className="hero__actions">
              <LinkButton to={user ? '/app' : '/register'} variant="primary" icon="ball">
                {user ? 'Abrir Futgool' : 'Empezar ahora'}
              </LinkButton>
              <a href="#como-funciona" className="btn btn--ghost btn--md">
                <span>Cómo funciona</span>
                <Icon name="chevronDown" size={17} />
              </a>
            </div>
            <div className="hero__summary">
              <div><strong>{summary.players}</strong><span>jugadores</span></div>
              <div><strong>{summary.matches}</strong><span>partidos</span></div>
              <div><strong>{summary.goals}</strong><span>goles validados</span></div>
              <div><strong>{summary.clans}</strong><span>clanes</span></div>
              <div><strong>{summary.tournaments}</strong><span>torneos</span></div>
            </div>
          </div>

          <div className="hero__visual" aria-hidden="true">
            <div className="hero-pitch">
              <div className="hero-pitch__line hero-pitch__line--mid" />
              <div className="hero-pitch__circle" />
              <div className="hero-pitch__box hero-pitch__box--top" />
              <div className="hero-pitch__box hero-pitch__box--bottom" />
              <div className="hero-pitch__chip hero-pitch__chip--one">
                <span className="hero-pitch__avatar">JM</span>
                <span>Javier M.</span>
                <strong>4.8</strong>
              </div>
              <div className="hero-pitch__chip hero-pitch__chip--two">
                <span className="hero-pitch__avatar hero-pitch__avatar--blue">VC</span>
                <span>Vicente C.</span>
                <strong>4.5</strong>
              </div>
              <div className="hero-pitch__score">
                <span>Equipo Verde</span>
                <strong>3 : 2</strong>
                <span>Equipo Azul</span>
              </div>
            </div>
            <div className="hero__float hero__float--top">
              <Icon name="chart" size={18} />
              <div><strong>+0.42</strong><small>evolución de rating</small></div>
            </div>
            <div className="hero__float hero__float--bottom">
              <Icon name="qr" size={18} />
              <div><strong>QR validado</strong><small>asistencia de equipo</small></div>
            </div>
          </div>
        </section>

        <section className="landing-section" id="como-funciona">
          <div className="landing-section__head">
            <span className="eyebrow">Todo conectado</span>
            <h2>Una app, seis piezas que trabajan juntas</h2>
            <p>Cada módulo comparte la misma información: tu perfil, tus partidos y tu reputación siempre están al día.</p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((feature) => (
              <article className="feature-card" key={feature.title}>
                <span className="feature-card__icon"><Icon name={feature.icon} size={22} /></span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-section--split">
          <div className="landing-panel">
            <span className="eyebrow">Juego limpio</span>
            <h2>Reglas claras para todos</h2>
            <p>
              Los árbitros validan goles, tarjetas y asistencias. Los equipos se arman con criterios deportivos
              y cada jugador recibe evaluaciones después del partido.
            </p>
            <div className="stack-flow">
              <span>Inscripción</span>
              <Icon name="arrowRight" size={18} />
              <span>Partido</span>
              <Icon name="arrowRight" size={18} />
              <span>Validación</span>
              <Icon name="arrowRight" size={18} />
              <span>Estadísticas</span>
            </div>
          </div>

          <div className="landing-panel landing-panel--demo">
            <span className="eyebrow">Demo lista para probar</span>
            <h2>Explora los tres roles</h2>
            <p>Entra con una cuenta de demostración y recorre la experiencia de jugador, árbitro y administrador.</p>
            <div className="demo-list">
              {DEMO.map((item) => (
                <div className="demo-item" key={item.email}>
                  <Badge tone={item.tone}>{item.role}</Badge>
                  <code>{item.email}</code>
                  <code>{item.password}</code>
                </div>
              ))}
            </div>
            <LinkButton to="/login" variant="secondary" icon="lock">Ir al inicio de sesión</LinkButton>
          </div>
        </section>
      </main>

      <footer className="landing__footer">
        <Logo compact />
        <p>Futgool Player App · Comunidad, competencia y estadísticas.</p>
        <span>Jugadores, árbitros y administradores trabajando para que cada partido cuente.</span>
      </footer>
    </div>
  );
}
