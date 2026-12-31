import type { AuditEvent } from '../types';
import { ROLE_LABEL, STATUS_LABEL, formatDateTime, titleCase } from '../labels';

/** The immutable audit trail, newest at the bottom. */
export function Timeline({ events }: { events: AuditEvent[] }) {
  if (!events || events.length === 0) {
    return <p className="empty">No history yet — this permit is still a draft.</p>;
  }
  return (
    <ol className="timeline">
      {events.map((e) => (
        <li key={e.id} className="timeline__item">
          <div className="timeline__dot" aria-hidden />
          <div className="timeline__body">
            <div className="timeline__headline">
              <strong>{titleCase(e.action)}</strong> by {e.actor}{' '}
              <span className="timeline__role">({ROLE_LABEL[e.actorRole]})</span>
            </div>
            <div className="timeline__sub">
              {STATUS_LABEL[e.fromStatus]} → {STATUS_LABEL[e.toStatus]} · {formatDateTime(e.createdAt)}
            </div>
            {e.comment && <p className="timeline__comment">“{e.comment}”</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
