import type { Permit, PermitStatus } from '../types';
import { RiskBadge, StatusBadge } from './StatusBadge';
import { WORK_TYPE_LABEL, formatDate } from '../labels';

const FILTERS: Array<{ value: 'ALL' | 'OPEN' | PermitStatus; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Needs attention' },
  { value: 'ACTIVE', label: 'In progress' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CLOSED', label: 'Closed' },
];

const OPEN_STATUSES: PermitStatus[] = ['DRAFT', 'PENDING_SUPERVISOR', 'PENDING_SAFETY'];

export function PermitList({
  permits,
  filter,
  onFilter,
  onOpen,
}: {
  permits: Permit[];
  filter: string;
  onFilter: (f: string) => void;
  onOpen: (id: string) => void;
}) {
  const shown = permits.filter((p) => {
    if (filter === 'ALL') return true;
    if (filter === 'OPEN') return OPEN_STATUSES.includes(p.status);
    return p.status === filter;
  });

  return (
    <section>
      <div className="filters" role="tablist" aria-label="Filter permits">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            role="tab"
            aria-selected={filter === f.value}
            className={`filters__btn ${filter === f.value ? 'is-active' : ''}`}
            onClick={() => onFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="empty">No permits here yet.</p>
      ) : (
        <ul className="permit-list">
          {shown.map((p) => (
            <li key={p.id}>
              <button type="button" className="permit-card" onClick={() => onOpen(p.id)}>
                <div className="permit-card__top">
                  <span className="permit-card__ref">{p.reference}</span>
                  <StatusBadge status={p.status} />
                </div>
                <h3 className="permit-card__title">{p.title}</h3>
                <div className="permit-card__meta">
                  <span>{WORK_TYPE_LABEL[p.workType]}</span>
                  <span aria-hidden>·</span>
                  <span>{p.location}</span>
                  <span aria-hidden>·</span>
                  <span>{formatDate(p.startDate)}</span>
                </div>
                <div className="permit-card__footer">
                  <RiskBadge risk={p.riskLevel} />
                  <span className="permit-card__by">{p.requestedBy}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
