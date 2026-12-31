// Shapes mirror the server's domain types. Kept here so the client builds
// without importing across workspaces.

export type Role = 'REQUESTER' | 'SUPERVISOR' | 'SAFETY_OFFICER';

export type WorkType =
  | 'ELECTRICAL'
  | 'HOT_WORK'
  | 'WORKING_AT_HEIGHT'
  | 'CONFINED_SPACE'
  | 'EXCAVATION'
  | 'GENERAL';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type PermitStatus =
  | 'DRAFT'
  | 'PENDING_SUPERVISOR'
  | 'PENDING_SAFETY'
  | 'APPROVED'
  | 'ACTIVE'
  | 'REJECTED'
  | 'CLOSED'
  | 'CANCELLED';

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
  reference: string;
  title: string;
  description: string;
  location: string;
  workType: WorkType;
  riskLevel: RiskLevel;
  requestedBy: string;
  startDate: string;
  endDate: string;
  status: PermitStatus;
  createdAt: string;
  updatedAt: string;
}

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

export interface AvailableAction {
  action: ActionType;
  to: PermitStatus;
  requiresComment: boolean;
  label: string;
}

export interface PermitDetail {
  permit: Permit;
  availableActions: AvailableAction[];
  history: AuditEvent[];
}

export interface Meta {
  workTypes: WorkType[];
  riskLevels: RiskLevel[];
  roles: Role[];
  statuses: PermitStatus[];
}
