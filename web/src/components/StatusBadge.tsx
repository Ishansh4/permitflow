import type { PermitStatus, RiskLevel } from '../types';
import { STATUS_LABEL, titleCase } from '../labels';

export function StatusBadge({ status }: { status: PermitStatus }) {
  return <span className={`badge badge--${status.toLowerCase()}`}>{STATUS_LABEL[status]}</span>;
}

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  return <span className={`risk risk--${risk.toLowerCase()}`}>{titleCase(risk)} risk</span>;
}
