import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { assistantApi } from '../../api';
import { Icon } from '../ui';

const QUICK_PROMPTS = [
  '¿Qué partidos hay este fin de semana?',
  'Busca porteros disponibles',
  '¿Quiénes buscan equipo?',
  '¿Qué partidos hay hoy?',
];

const WELCOME = {
  id: 'welcome',
  role: 'assistant',
  content: 'Hola, soy Chieku. Puedo ayudarte a encontrar partidos por fecha y hora, o jugadores por posición, ciudad y nivel. ¿Qué buscas?',
  results: [],
};

let messageId = 0;
const nextId = () => {
  messageId += 1;
  return `m-${messageId}`;
};

export function AssistantDock() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, sending, open]);

  const send = async (text) => {
    const message = String(text || input).trim();
    if (message.length < 2 || sending) return;
    const history = messages
      .filter((item) => item.role === 'user' || item.role === 'assistant')
      .slice(-6)
      .map((item) => ({ role: item.role, content: item.content }));
    setMessages((current) => [...current, { id: nextId(), role: 'user', content: message, results: [] }]);
    setInput('');
    setSending(true);
    setError(null);
    try {
      const result = await assistantApi.chat(message, history);
      setMessages((current) => [
        ...current,
        {
          id: nextId(),
          role: 'assistant',
          content: result.answer,
          results: result.results || [],
          ai: result.ai,
        },
      ]);
    } catch (err) {
      setError(err?.message || 'No pudimos contactar al asistente.');
      setMessages((current) => [
        ...current,
        {
          id: nextId(),
          role: 'assistant',
          content: 'No pude completar la consulta. Inténtalo otra vez en unos segundos.',
          results: [],
          failed: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    send();
  };

  return (
    <>
      <button
        type="button"
        className={`assistant-fab ${open ? 'assistant-fab--hidden' : ''}`}
        onClick={() => setOpen(true)}
        aria-label="Abrir asistente Chieku"
      >
        <span className="assistant-fab__icon"><Icon name="spark" size={20} /></span>
        <span>Chieku</span>
      </button>

      {open ? (
        <aside className="assistant" role="dialog" aria-label="Asistente Chieku" aria-modal="false">
          <header className="assistant__head">
            <span className="assistant__avatar"><Icon name="spark" size={18} /></span>
            <div className="assistant__title">
              <strong>Chieku</strong>
              <small>Busca partidos y jugadores</small>
            </div>
            <button type="button" className="icon-btn icon-btn--small" onClick={() => setOpen(false)} aria-label="Cerrar asistente">
              <Icon name="close" size={18} />
            </button>
          </header>

          <div className="assistant__body" ref={listRef}>
            {messages.map((message) => (
              <div key={message.id} className={`assistant-msg assistant-msg--${message.role}`}>
                <div className="assistant-msg__bubble">
                  <p>{message.content}</p>
                </div>
                {message.results?.length ? (
                  <div className="assistant-results">
                    {message.results.map((item) => (
                      <Link
                        key={`${item.type}-${item.id}`}
                        to={item.href}
                        className="assistant-result"
                        onClick={() => setOpen(false)}
                      >
                        <span className={`assistant-result__icon assistant-result__icon--${item.type}`}>
                          <Icon name={item.type === 'match' ? 'ball' : 'user'} size={15} />
                        </span>
                        <span className="assistant-result__copy">
                          <strong>{item.title}</strong>
                          <small>{item.subtitle}</small>
                        </span>
                        <Icon name="chevronRight" size={15} />
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}

            {sending ? (
              <div className="assistant-msg assistant-msg--assistant">
                <div className="assistant-msg__bubble assistant-msg__bubble--typing" aria-label="Chieku está escribiendo">
                  <span /><span /><span />
                </div>
              </div>
            ) : null}
          </div>

          {error ? <p className="assistant__error"><Icon name="alert" size={14} /> {error}</p> : null}

          {messages.length <= 1 ? (
            <div className="assistant__quick">
              {QUICK_PROMPTS.map((prompt) => (
                <button key={prompt} type="button" className="chip" onClick={() => send(prompt)} disabled={sending}>
                  {prompt}
                </button>
              ))}
            </div>
          ) : null}

          <form className="assistant__form" onSubmit={submit}>
            <input
              ref={inputRef}
              type="text"
              className="assistant__input"
              value={input}
              maxLength={600}
              placeholder="Ej: partidos el sábado desde las 18:00"
              onChange={(event) => setInput(event.target.value)}
              aria-label="Consulta para Chieku"
            />
            <button type="submit" className="assistant__send" disabled={sending || input.trim().length < 2} aria-label="Enviar consulta">
              <Icon name="send" size={18} />
            </button>
          </form>
          <p className="assistant__note">Solo consulta partidos y perfiles públicos de Futgool.</p>
        </aside>
      ) : null}
    </>
  );
}
