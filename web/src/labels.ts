// Turn the API's SCREAMING_SNAKE constants into human-friendly labels.

import type { PermitStatus, Role, WorkType } from './types';

export const STATUS_LABEL: Record<PermitStatus, string> = {
  DRAFT: 'Draft',
  PENDING_SUPERVISOR: 'Awaiting supervisor',
  PENDING_SAFETY: 'Awaiting safety officer',
  APPROVED: 'Approved',
  ACTIVE: 'Work in progress',
  REJECTED: 'Rejected',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
};

export const ROLE_LABEL: Record<Role, string> = {
  REQUESTER: 'Requester',
  SUPERVISOR: 'Supervisor',
  SAFETY_OFFICER: 'Safety officer',
};

export const WORK_TYPE_LABEL: Record<WorkType, string> = {
  ELECTRICAL: 'Electrical',
  HOT_WORK: 'Hot work',
  WORKING_AT_HEIGHT: 'Working at height',
  CONFINED_SPACE: 'Confined space',
  EXCAVATION: 'Excavation',
  GENERAL: 'General',
};

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
}
