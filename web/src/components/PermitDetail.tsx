import { useState } from 'react';
import type { AvailableAction, PermitDetail as PermitDetailData, Role } from '../types';
import { RiskBadge, StatusBadge } from './StatusBadge';
import { Timeline } from './Timeline';
import { ROLE_LABEL, WORK_TYPE_LABEL, formatDate } from '../labels';

export function PermitDetail({
  data,
  role,
  actionError,
  busy,
  onAction,
  onBack,
}: {
  data: PermitDetailData;
  role: Role;
  actionError: string | null;
  busy: boolean;
  onAction: (action: AvailableAction, comment: string) => void;
  onBack: () => void;
}) {
  const { permit, availableActions, history } = data;
  const [comment, setComment] = useState('');
  const needsComment = availableActions.some((a) => a.requiresComment);

  return (
    <article className="detail">
      <button type="button" className="link-back" onClick={onBack}>
        ← All permits
      </button>

      <header className="detail__header">
        <div>
          <span className="detail__ref">{permit.reference}</span>
          <h2>{permit.title}</h2>
        </div>
        <StatusBadge status={permit.status} />
      </header>

      <dl className="detail__grid">
        <div>
          <dt>Work type</dt>
          <dd>{WORK_TYPE_LABEL[permit.workType]}</dd>
        </div>
        <div>
          <dt>Risk</dt>
          <dd>
            <RiskBadge risk={permit.riskLevel} />
          </dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>{permit.location}</dd>
        </div>
        <div>
          <dt>Requested by</dt>
          <dd>{permit.requestedBy}</dd>
        </div>
        <div>
          <dt>Dates</dt>
          <dd>
            {formatDate(permit.startDate)} – {formatDate(permit.endDate)}
          </dd>
        </div>
      </dl>

      {permit.description && <p className="detail__description">{permit.description}</p>}

      <section className="actions-panel">
        <h3>
          Actions <span className="actions-panel__role">as {ROLE_LABEL[role]}</span>
        </h3>
        {availableActions.length === 0 ? (
          <p className="empty">Nothing for you to do here right now. Try switching role.</p>
        ) : (
          <>
            {needsComment && (
              <label className="field">
                <span>Comment {`(required to reject)`}</span>
                <textarea
                  value={comment}
                  rows={2}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Reason / notes"
                />
              </label>
            )}
            <div className="actions-panel__buttons">
              {availableActions.map((a) => (
                <button
                  key={a.action}
                  type="button"
                  className={`btn ${a.action === 'reject' ? 'btn--danger' : a.action === 'approve' || a.action === 'submit' ? 'btn--primary' : 'btn--ghost'}`}
                  disabled={busy || (a.requiresComment && comment.trim() === '')}
                  onClick={() => {
                    onAction(a, comment);
                    setComment('');
                  }}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </>
        )}
        {actionError && <p className="form__error">{actionError}</p>}
      </section>

      <section className="history-panel">
        <h3>History</h3>
        <Timeline events={history} />
      </section>
    </article>
  );
}
