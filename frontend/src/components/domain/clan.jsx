import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Badge, Button, EmptyState, Icon, Textarea } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime, relativeDate, statusLabel, statusTone } from '../../utils/format';

export function ClanCard({ clan }) {
  return (
    <Link to={`/app/clans/${clan.id}`} className="clan-card" style={{ '--clan-color': clan.color || 'var(--lime)' }}>
      <div className="clan-card__head">
        <span className="clan-card__tag">{clan.tag}</span>
        <Badge tone={clan.is_open ? 'lime' : 'amber'}>{clan.is_open ? 'Abierto' : 'Con solicitud'}</Badge>
      </div>
      <h3>{clan.name}</h3>
      <p>{clan.description || 'Clan de la comunidad Futgool.'}</p>
      <div className="clan-card__stats">
        <span><Icon name="users" size={15} /> {clan.member_count} miembros</span>
        {(clan.avg_rating || 0) > 0 ? <span><Icon name="star" size={15} /> {Number(clan.avg_rating).toFixed(1)}</span> : null}
        {clan.pending_count > 0 ? <span><Icon name="clock" size={15} /> {clan.pending_count} pendientes</span> : null}
      </div>
      <div className="clan-card__footer">
        <span>{clan.my_status === 'active' ? 'Ya eres miembro' : clan.my_status === 'pending' ? 'Solicitud pendiente' : clan.last_activity ? `Activo ${relativeDate(clan.last_activity)}` : `Liderado por ${clan.creator_name}`}</span>
        <Icon name="chevronRight" size={17} />
      </div>
    </Link>
  );
}

export function PostFeed({ clanId, posts = [], permissions = {}, onPublish, onDelete, publishing = false }) {
  const { user } = useAuth();
  const [content, setContent] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    const value = content.trim();
    if (value.length < 2) return;
    const ok = await onPublish?.(value);
    if (ok !== false) setContent('');
  };

  const remove = async (postId) => {
    setDeletingId(postId);
    try {
      await onDelete?.(postId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="post-feed">
      {permissions.can_post ? (
        <form className="post-composer" onSubmit={submit}>
          <Avatar name={user?.name} color={user?.profile?.avatar_color} size="sm" />
          <div className="post-composer__body">
            <Textarea
              rows={3}
              placeholder="Comparte una convocatoria, resultado o mensaje con tu clan…"
              value={content}
              maxLength={1000}
              onChange={(event) => setContent(event.target.value)}
            />
            <div className="post-composer__actions">
              <small>{content.length}/1000</small>
              <Button type="submit" size="sm" variant="primary" icon="send" loading={publishing} disabled={content.trim().length < 2}>
                Publicar
              </Button>
            </div>
          </div>
        </form>
      ) : permissions.is_member ? null : (
        <p className="muted post-feed__hint">Únete al clan para publicar en el muro.</p>
      )}

      {posts.length === 0 ? (
        <EmptyState icon="send" title="Muro vacío" text="Sé el primero en publicar algo para el clan." className="empty-state--inline" />
      ) : (
        <ul className="post-list">
          {posts.map((post) => {
            const mine = Number(post.user_id) === Number(user?.id);
            const canDelete = mine || permissions.is_officer || user?.role === 'admin';
            return (
              <li className="post" key={post.id}>
                <Avatar name={post.name} color={post.avatar_color} size="sm" />
                <div className="post__body">
                  <div className="post__head">
                    <strong>{post.name}</strong>
                    <small title={formatDateTime(post.created_at)}>{relativeDate(post.created_at)}</small>
                    {canDelete ? (
                      <button type="button" className="icon-btn icon-btn--small" onClick={() => remove(post.id)} disabled={deletingId === post.id} aria-label="Eliminar publicación">
                        <Icon name="trash" size={15} />
                      </button>
                    ) : null}
                  </div>
                  <p>{post.content}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ChallengeList({ challenges = [], clanId, permissions = {}, onRespond, respondingId = null }) {
  if (!challenges.length) {
    return (
      <EmptyState
        icon="swap"
        title="Sin desafíos"
        text="Los clanes pueden retarse entre sí. Al aceptar, se crea automáticamente un partido para coordinar."
        className="empty-state--inline"
      />
    );
  }

  return (
    <ul className="challenge-list">
      {challenges.map((challenge) => {
        const isOpponent = Number(challenge.opponent_clan_id) === Number(clanId);
        const pending = challenge.status === 'pending';
        return (
          <li className={`challenge challenge--${challenge.status}`} key={challenge.id}>
            <div className="challenge__top">
              <div className="challenge__clans">
                <span className="challenge__clan">
                  <span className="challenge__swatch" style={{ background: challenge.challenger_color || 'var(--lime)' }} />
                  {challenge.challenger_name}
                </span>
                <Icon name="swap" size={16} />
                <span className="challenge__clan">
                  <span className="challenge__swatch" style={{ background: challenge.opponent_color || 'var(--blue)' }} />
                  {challenge.opponent_name}
                </span>
              </div>
              <Badge tone={statusTone(challenge.status)}>{statusLabel(challenge.status)}</Badge>
            </div>

            <div className="challenge__meta">
              <span><Icon name="calendar" size={14} /> {formatDateTime(challenge.proposed_date)}</span>
              <span><Icon name="pin" size={14} /> {challenge.location}</span>
              <span>Propuesto por {challenge.proposed_by_name}</span>
            </div>

            {challenge.message ? <p>{challenge.message}</p> : null}

            <div className="challenge__footer">
              {challenge.match_id ? (
                <Link to={`/app/matches/${challenge.match_id}`} className="inline-link">
                  Ver partido creado <Icon name="arrowRight" size={14} />
                </Link>
              ) : (
                <span className="muted">
                  {pending
                    ? isOpponent
                      ? 'Tu clan debe responder este desafío.'
                      : 'Esperando respuesta del clan rival.'
                    : 'Sin partido asociado.'}
                </span>
              )}

              {pending && isOpponent && permissions.can_challenge ? (
                <div className="challenge__actions">
                  <Button size="sm" variant="primary" icon="check" loading={respondingId === challenge.id} onClick={() => onRespond?.(challenge.id, true)}>
                    Aceptar
                  </Button>
                  <Button size="sm" variant="ghost" icon="close" loading={respondingId === challenge.id} onClick={() => onRespond?.(challenge.id, false)}>
                    Rechazar
                  </Button>
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
