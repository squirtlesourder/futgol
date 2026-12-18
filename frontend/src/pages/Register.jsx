import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fieldError } from '../utils/ui';
import { POSITIONS } from '../utils/format';
import { Alert, Button, Checkbox, Icon, Input, Select } from '../components/ui';
import { Logo } from '../components/layout/Logo';

export function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    role: 'player',
    position: 'polivalente',
    birthdate: '',
  });
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    const localFields = {};
    if (form.name.trim().length < 2) localFields.name = 'Escribe al menos 2 caracteres.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) localFields.email = 'Ingresa un correo válido.';
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      localFields.password = 'Mínimo 8 caracteres, con al menos una letra y un número.';
    }
    if (form.password !== form.confirm) localFields.confirm = 'Las contraseñas no coinciden.';
    if (!accepted) localFields.accepted = 'Debes aceptar las reglas de la comunidad.';
    if (Object.keys(localFields).length) {
      setError({ message: 'Revisa los campos marcados.', fields: localFields });
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        position: form.position,
        birthdate: form.birthdate || null,
      });
      toast.success(`Cuenta creada. Bienvenido, ${user.name}.`);
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen auth-screen--register">
      <div className="auth-screen__aside">
        <Logo to="/" />
        <div className="auth-screen__pitch" aria-hidden="true">
          <span className="auth-screen__pitch-circle" />
          <span className="auth-screen__pitch-line" />
        </div>
        <div className="auth-screen__quote">
          <span className="eyebrow">Nueva cuenta</span>
          <h2>Tu historial empieza en el próximo partido.</h2>
          <p>Perfil deportivo, evaluaciones, clanes y torneos. Todo queda ligado a tu cuenta y a tu rendimiento real.</p>
          <div className="auth-screen__bullets">
            <span><Icon name="check" size={16} /> Cuenta de jugador o árbitro</span>
            <span><Icon name="check" size={16} /> Evaluaciones de compañeros</span>
            <span><Icon name="check" size={16} /> Historial de partidos y torneos</span>
          </div>
        </div>
        <Link to="/" className="auth-screen__back"><Icon name="arrowLeft" size={16} /> Volver al inicio</Link>
      </div>

      <div className="auth-screen__main">
        <div className="auth-card auth-card--wide">
          <header className="auth-card__head">
            <span className="eyebrow">Crear cuenta</span>
            <h1>Entra a la comunidad</h1>
            <p>Elige si quieres competir como jugador o dirigir y validar partidos como árbitro.</p>
          </header>

          {error ? (
            <Alert tone="danger" title="Revisa la información">
              {error.message}
            </Alert>
          ) : null}

          <form className="auth-form" onSubmit={submit}>
            <div className="field field--full">
              <span className="field__label">Tipo de cuenta</span>
              <div className="role-picker" role="radiogroup" aria-label="Tipo de cuenta">
                {[
                  { value: 'player', icon: 'ball', title: 'Jugador', text: 'Inscríbete en partidos, compite y evalúa a tus compañeros.' },
                  { value: 'referee', icon: 'whistle', title: 'Árbitro', text: 'Organiza partidos, valida eventos y confirma asistencias.' },
                ].map((option) => (
                  <label
                    key={option.value}
                    className={`role-picker__option role-picker__option--${option.value}${form.role === option.value ? ' is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={option.value}
                      checked={form.role === option.value}
                      onChange={() => update({ role: option.value })}
                    />
                    <span className="role-picker__icon"><Icon name={option.icon} size={20} /></span>
                    <span className="role-picker__copy">
                      <strong>{option.title}</strong>
                      <small>{option.text}</small>
                    </span>
                    <span className="role-picker__check" aria-hidden="true"><Icon name="check" size={14} /></span>
                  </label>
                ))}
              </div>
              <span className="field__hint">Un administrador puede cambiar tu rol más adelante.</span>
            </div>

            <div className="form-grid">
              <Input
                label="Nombre completo"
                value={form.name}
                icon="user"
                autoComplete="name"
                error={fieldError(error, 'name')}
                onChange={(event) => update({ name: event.target.value })}
                required
              />
              <Input
                label="Correo electrónico"
                type="email"
                icon="mail"
                autoComplete="email"
                value={form.email}
                error={fieldError(error, 'email')}
                onChange={(event) => update({ email: event.target.value })}
                required
              />
              <Input
                label="Contraseña"
                type="password"
                icon="lock"
                autoComplete="new-password"
                hint="Mínimo 8 caracteres, una letra y un número."
                value={form.password}
                error={fieldError(error, 'password')}
                onChange={(event) => update({ password: event.target.value })}
                required
              />
              <Input
                label="Confirmar contraseña"
                type="password"
                icon="lock"
                autoComplete="new-password"
                value={form.confirm}
                error={fieldError(error, 'confirm')}
                onChange={(event) => update({ confirm: event.target.value })}
                required
              />
              <Select
                label="Posición preferida"
                value={form.position}
                error={fieldError(error, 'position')}
                onChange={(event) => update({ position: event.target.value })}
              >
                {POSITIONS.map((position) => <option key={position.value} value={position.value}>{position.label}</option>)}
              </Select>
              <Input
                label="Fecha de nacimiento"
                type="date"
                value={form.birthdate}
                error={fieldError(error, 'birthdate')}
                onChange={(event) => update({ birthdate: event.target.value })}
              />
            </div>

            <Checkbox
              label="Acepto las reglas de la comunidad Futgool"
              description="Respeto entre jugadores, evaluaciones honestas y uso responsable de los datos."
              checked={accepted}
              error={fieldError(error, 'accepted')}
              onChange={(event) => setAccepted(event.target.checked)}
            />

            <Button type="submit" variant="primary" size="lg" loading={loading} icon="ball">
              Crear mi cuenta
            </Button>
          </form>

          <footer className="auth-card__footer">
            ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
          </footer>
        </div>
      </div>
    </div>
  );
}
