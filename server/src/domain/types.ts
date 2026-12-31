/**
 * Core domain types for PermitFlow.
 *
 * A "permit to work" is a formal request to carry out a potentially hazardous
 * job (electrical work, hot work, working at height, ...). Before the work can
 * start it must be approved by a supervisor and then by a safety officer.
 */

/** Who is acting on a permit. In a real system this comes from authentication. */
export type Role = 'REQUESTER' | 'SUPERVISOR' | 'SAFETY_OFFICER';

export const ROLES: Role[] = ['REQUESTER', 'SUPERVISOR', 'SAFETY_OFFICER'];

/** The kind of work a permit covers. */
export type WorkType =
  | 'ELECTRICAL'
  | 'HOT_WORK'
  | 'WORKING_AT_HEIGHT'
  | 'CONFINED_SPACE'
  | 'EXCAVATION'
  | 'GENERAL';

export const WORK_TYPES: WorkType[] = [
  'ELECTRICAL',
  'HOT_WORK',
  'WORKING_AT_HEIGHT',
  'CONFINED_SPACE',
  'EXCAVATION',
  'GENERAL',
];

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export const RISK_LEVELS: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH'];

/**
 * The lifecycle of a permit. The two PENDING_* states are the approval chain:
 * a submitted permit waits for a supervisor, then for a safety officer.
 */
export type PermitStatus =
  | 'DRAFT'
  | 'PENDING_SUPERVISOR'
  | 'PENDING_SAFETY'
  | 'APPROVED'
  | 'ACTIVE'
  | 'REJECTED'
  | 'CLOSED'
  | 'CANCELLED';

export const PERMIT_STATUSES: PermitStatus[] = [
  'DRAFT',
  'PENDING_SUPERVISOR',
  'PENDING_SAFETY',
  'APPROVED',
  'ACTIVE',
  'REJECTED',
  'CLOSED',
  'CANCELLED',
];

/** An action a user can take to move a permit through its lifecycle. */
export type ActionType =
  | 'submit'
  | 'approve'
  | 'reject'
  | 'activate'
  | 'close'
  | 'cancel'
  | 'revise';

export interface Permit {
  id: string;
  /** Human-friendly reference, e.g. "PTW-00042". */
  reference: string;
  title: string;
  description: string;
  location: string;
  workType: WorkType;
  riskLevel: RiskLevel;
  requestedBy: string;
  /** ISO date strings (YYYY-MM-DD). */
  startDate: string;
  endDate: string;
  status: PermitStatus;
  createdAt: string;
  updatedAt: string;
}

/** Fields a requester supplies when creating or editing a draft. */
export interface PermitInput {
  title: string;
  description: string;
  location: string;
  workType: WorkType;
  riskLevel: RiskLevel;
  requestedBy: string;
  startDate: string;
  endDate: string;
}

/** One entry in a permit's immutable audit trail. */
export interface AuditEvent {
  id: string;
  permitId: string;
  action: ActionType;
  actorRole: Role;
  actor: string;
  fromStatus: PermitStatus;
  toStatus: PermitStatus;
  comment: string | null;
  createdAt: string;
}
