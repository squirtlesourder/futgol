import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { matchApi } from '../api';
import { useDocumentTitle } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/format';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  Input,
  LinkButton,
  PageHeader,
  SectionHeader,
} from '../components/ui';

const READER_ID = 'futgool-qr-reader';

export function QrValidate() {
  useDocumentTitle('Validar QR');
  const toast = useToast();
  const [token, setToken] = useState('');
  const [validating, setValidating] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const scannerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        scanner.stop().catch(() => {}).finally(() => {
          try { scanner.clear(); } catch { /* noop */ }
        });
      }
    };
  }, []);

  const validate = async (rawToken) => {
    const value = (rawToken ?? token).trim();
    if (!value) {
      toast.warning('Ingresa o escanea un token QR.');
      return;
    }
    setValidating(true);
    setError(null);
    try {
      const data = await matchApi.validateQr(value);
      setResult(data);
      setToken(value);
      toast.success('Asistencia validada correctamente.');
    } catch (err) {
      setResult(null);
      setError(err);
    } finally {
      if (mountedRef.current) setValidating(false);
    }
  };

  const stopScan = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setScanning(false);
    if (!scanner) return;
    try {
      await scanner.stop();
      scanner.clear();
    } catch {
      /* la cámara ya estaba detenida */
    }
  };

  const startScan = async () => {
    setCameraError(null);
    setError(null);
    if (!window.isSecureContext) {
      setCameraError('La cámara solo funciona en https o en localhost. Abre la app desde http://localhost:5173 o usa el token manual.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Este navegador no expone acceso a la cámara. Usa el ingreso manual del token.');
      return;
    }
    try {
      const scanner = new Html5Qrcode(READER_ID, { verbose: false });
      scannerRef.current = scanner;
      setScanning(true);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1 },
        async (decodedText) => {
          if (!mountedRef.current) return;
          setToken(decodedText);
          await stopScan();
          validate(decodedText);
        },
        () => {},
      );
    } catch (err) {
      setScanning(false);
      scannerRef.current = null;
      setCameraError(
        err?.message?.includes('Permission')
          ? 'Permiso de cámara denegado. Habilítalo en el navegador o usa el token manual.'
          : 'No pudimos iniciar la cámara. Revisa que no esté en uso por otra aplicación o usa el token manual.',
      );
    }
  };

  const reset = () => {
    setResult(null);
    setError(null);
    setToken('');
  };

  return (
    <div className="page qr-page">
      <PageHeader
        eyebrow="Control de asistencia"
        title="Validar código QR"
        subtitle="Escanea el QR del equipo o pega su token. Cada código es de un solo uso y queda registrado con quién lo validó."
        actions={<LinkButton to="/app/matches" variant="ghost" icon="arrowLeft">Ir a partidos</LinkButton>}
      />

      <div className="qr-page__grid">
        <Card className="qr-page__scanner">
          <SectionHeader
            eyebrow="Escáner"
            title="Escanear con la cámara"
            subtitle="Apunta al QR que muestra el organizador o el árbitro en la cancha."
          />

          <div className={`qr-reader ${scanning ? 'qr-reader--live' : ''}`}>
            <div id={READER_ID} className="qr-reader__viewport" />
            {!scanning ? (
              <div className="qr-reader__placeholder">
                <span className="qr-reader__icon"><Icon name="qr" size={40} /></span>
                <p>La cámara se activa solo cuando lo pides.</p>
                <Button variant="primary" icon="camera" onClick={startScan}>Activar cámara</Button>
              </div>
            ) : null}
          </div>

          {scanning ? (
            <Button variant="ghost" icon="cameraOff" onClick={stopScan}>Detener cámara</Button>
          ) : null}

          {cameraError ? <Alert tone="warning" title="Cámara no disponible">{cameraError}</Alert> : null}

          <div className="qr-page__divider"><span>o ingresa el token manualmente</span></div>

          <form
            className="qr-manual"
            onSubmit={(event) => {
              event.preventDefault();
              validate();
            }}
          >
            <Input
              label="Token del QR"
              icon="key"
              placeholder="FTG-…"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              required
            />
            <Button type="submit" variant="primary" icon="check" loading={validating}>Validar asistencia</Button>
          </form>

          <Alert tone="info" title="¿Quién puede validar?">
            El organizador del partido, el árbitro asignado o un administrador. Un jugador no puede validar su propia asistencia con el QR: debe hacerlo el responsable del partido.
          </Alert>
        </Card>

        <div className="qr-page__result">
          {error ? (
            <Card className="qr-result qr-result--error">
              <span className="qr-result__icon"><Icon name="alert" size={26} /></span>
              <div>
                <Badge tone="red">Validación rechazada</Badge>
                <h2>No se pudo validar el QR</h2>
                <p>{error.message}</p>
                {error.code === 'QR_ALREADY_USED' ? (
                  <small>El código ya fue utilizado. Solicita al organizador que emita uno nuevo.</small>
                ) : null}
                {error.code === 'QR_FORBIDDEN' ? (
                  <small>Solo el organizador, el árbitro del partido o un administrador pueden validar este código.</small>
                ) : null}
                {error.code === 'QR_EXPIRED' ? (
                  <small>El código superó su tiempo de validez. El organizador debe reemitirlo.</small>
                ) : null}
                <div className="qr-result__actions">
                  <Button variant="secondary" icon="refresh" onClick={() => validate()}>Reintentar</Button>
                  <Button variant="ghost" onClick={reset}>Limpiar</Button>
                </div>
              </div>
            </Card>
          ) : null}

          {result ? (
            <Card className="qr-result qr-result--success">
              <div className="qr-result__head">
                <span className="qr-result__icon"><Icon name="check" size={26} /></span>
                <div>
                  <Badge tone="lime">Asistencia validada</Badge>
                  <h2>{result.team.name}</h2>
                  <p>{result.match.title}</p>
                  <small>{result.message}</small>
                </div>
              </div>

              <dl className="fact-list">
                <div><dt>Partido</dt><dd>{formatDateTime(result.match.match_date)}</dd></div>
                <div><dt>Equipo</dt><dd><span className="qr-result__swatch" style={{ background: result.team.color || 'var(--lime)' }} /> {result.team.name}</dd></div>
                <div><dt>Validado por</dt><dd>{result.validated_by}</dd></div>
                <div><dt>Momento</dt><dd>{formatDateTime(result.validated_at)}</dd></div>
              </dl>

              <div className="qr-result__members">
                <h4>Jugadores marcados presentes</h4>
                {result.team.members.length === 0 ? (
                  <p className="muted">El equipo no tiene jugadores asignados.</p>
                ) : (
                  <ul>
                    {result.team.members.map((member) => (
                      <li key={member.id}>
                        <Avatar name={member.name} color={member.avatar_color} size="xs" />
                        <span>{member.name}</span>
                        <Badge tone="lime" dot>Presente</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="qr-result__actions">
                <LinkButton to={`/app/matches/${result.match.id}`} variant="primary" icon="ball">Abrir partido</LinkButton>
                <Button variant="ghost" icon="refresh" onClick={reset}>Validar otro QR</Button>
              </div>
            </Card>
          ) : null}

          {!result && !error ? (
            <Card className="qr-result qr-result--idle">
              <EmptyState
                icon="qr"
                title="Esperando un código válido"
                text="Al validar verás el partido, el equipo y la lista de jugadores marcados como presentes. El token se invalida automáticamente."
                className="empty-state--inline"
              />
              <div className="qr-how">
                <h4>Cómo funciona</h4>
                <ol>
                  <li><span>1</span> El organizador genera un QR por equipo desde el detalle del partido.</li>
                  <li><span>2</span> El árbitro u organizador escanea el código en la cancha.</li>
                  <li><span>3</span> El sistema marca la asistencia y quema el código para siempre.</li>
                </ol>
              </div>
              <Link to="/app/matches?scope=organizing" className="inline-link">
                Ver partidos que organizo <Icon name="arrowRight" size={15} />
              </Link>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
