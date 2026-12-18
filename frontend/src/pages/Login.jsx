import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fieldError } from '../utils/ui';
import { Alert, Badge, Button, Icon, Input } from '../components/ui';
import { Logo } from '../components/layout/Logo';

const DEMO = [
  { label: 'Admin', email: 'admin@futgool.cl', password: 'Admin123!' },
  { label: 'Árbitro', email: 'arbitro@futgool.cl', password: 'Arbitro123!' },
  { label: 'Jugador', email: 'jugador@futgool.cl', password: 'Jugador123!' },
];

export function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const target = location.state?.from?.pathname || '/app';

  const submit = async (event) => {
    event.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError({ message: 'Completa tu correo y contraseña.', fields: {} });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const user = await login(form.email.trim(), form.password);
      toast.success(`Bienvenido, ${user.name}.`);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-screen__aside">
        <Logo to="/" />
        <div className="auth-screen__pitch" aria-hidden="true">
          <span className="auth-screen__pitch-circle" />
          <span className="auth-screen__pitch-line" />
        </div>
        <div className="auth-screen__quote">
          <span className="eyebrow">Futgool Player App</span>
          <h2>El vestuario digital de CHIEKURO.</h2>
          <p>Partidos, equipos, torneos y reputación deportiva en un solo lugar. Tu historial te acompaña en cada partido.</p>
          <div className="auth-screen__bullets">
            <span><Icon name="check" size={16} /> Partidos y torneos organizados</span>
            <span><Icon name="check" size={16} /> Evaluaciones y reputación real</span>
            <span><Icon name="check" size={16} /> Panel propio para cada rol</span>
          </div>
        </div>
        <Link to="/" className="auth-screen__back"><Icon name="arrowLeft" size={16} /> Volver al inicio</Link>
      </div>

      <div className="auth-screen__main">
        <div className="auth-card">
          <header className="auth-card__head">
            <span className="eyebrow">Iniciar sesión</span>
            <h1>Vuelve a la cancha</h1>
            <p>Usa tu cuenta de jugador, árbitro o administrador.</p>
          </header>

          {error ? (
            <Alert tone="danger" title="No pudimos iniciar tu sesión">
              {error.message}
            </Alert>
          ) : null}

          <form className="auth-form" onSubmit={submit}>
            <Input
              label="Correo electrónico"
              type="email"
              icon="mail"
              autoComplete="email"
              value={form.email}
              error={fieldError(error, 'email')}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              required
            />
            <Input
              label="Contraseña"
              type="password"
              icon="lock"
              autoComplete="current-password"
              value={form.password}
              error={fieldError(error, 'password')}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              required
            />
            <Button type="submit" variant="primary" size="lg" loading={loading} icon="lock">
              Entrar a Futgool
            </Button>
          </form>

          <div className="demo-login">
            <span className="demo-login__label">Acceso rápido de demostración</span>
            <div className="demo-login__buttons">
              {DEMO.map((item) => (
                <button
                  key={item.email}
                  type="button"
                  className="demo-login__button"
                  onClick={() => setForm({ email: item.email, password: item.password })}
                >
                  <Badge tone={item.label === 'Admin' ? 'violet' : item.label === 'Árbitro' ? 'amber' : 'lime'}>{item.label}</Badge>
                  <span>{item.email}</span>
                </button>
              ))}
            </div>
          </div>

          <footer className="auth-card__footer">
            ¿Todavía no tienes cuenta? <Link to="/register">Regístrate gratis</Link>
          </footer>
        </div>
      </div>
    </div>
  );
}
