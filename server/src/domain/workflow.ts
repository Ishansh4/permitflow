/**
 * The PermitFlow workflow engine.
 *
 * This module is pure: it has no database, no network and no clock of its own
 * (the caller passes the timestamp in). That makes the approval rules easy to
 * reason about and easy to test in isolation — see test/workflow.test.ts.
 *
 * The whole lifecycle is described by a single transition table. Everything
 * else (which actions a role may take, what a transition does) is derived from
 * it, so the rules live in exactly one place.
 */

import type {
  ActionType,
  Permit,
  PermitStatus,
  Role,
} from './types.js';

/** A single legal transition: "from this status, this role may do this action, moving to that status". */
interface Transition {
  from: PermitStatus;
  action: ActionType;
  role: Role;
  to: PermitStatus;
  /** Whether this action requires a comment (rejections always explain why). */
  requiresComment?: boolean;
  /** Short human-readable label for the button/UI. */
  label: string;
}

const TRANSITIONS: Transition[] = [
  // The requester prepares and submits the permit.
  { from: 'DRAFT', action: 'submit', role: 'REQUESTER', to: 'PENDING_SUPERVISOR', label: 'Submit for approval' },
  { from: 'DRAFT', action: 'cancel', role: 'REQUESTER', to: 'CANCELLED', label: 'Cancel request' },

  // Stage 1 of the approval chain: the supervisor.
  { from: 'PENDING_SUPERVISOR', action: 'approve', role: 'SUPERVISOR', to: 'PENDING_SAFETY', label: 'Approve (supervisor)' },
  { from: 'PENDING_SUPERVISOR', action: 'reject', role: 'SUPERVISOR', to: 'REJECTED', requiresComment: true, label: 'Reject' },

  // Stage 2 of the approval chain: the safety officer.
  { from: 'PENDING_SAFETY', action: 'approve', role: 'SAFETY_OFFICER', to: 'APPROVED', label: 'Approve (safety officer)' },
  { from: 'PENDING_SAFETY', action: 'reject', role: 'SAFETY_OFFICER', to: 'REJECTED', requiresComment: true, label: 'Reject' },

  // An approved permit can be put into effect, then closed once the work is done.
  { from: 'APPROVED', action: 'activate', role: 'REQUESTER', to: 'ACTIVE', label: 'Start work' },
  { from: 'APPROVED', action: 'cancel', role: 'REQUESTER', to: 'CANCELLED', label: 'Cancel request' },
  { from: 'ACTIVE', action: 'close', role: 'REQUESTER', to: 'CLOSED', label: 'Close permit' },

  // A rejected permit can be revised and resubmitted.
  { from: 'REJECTED', action: 'revise', role: 'REQUESTER', to: 'DRAFT', label: 'Revise and resubmit' },
];

/** Statuses from which no further action is possible. */
export const TERMINAL_STATUSES: PermitStatus[] = ['CLOSED', 'CANCELLED'];

export function isTerminal(status: PermitStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

/** A transition a given role may perform on a permit right now. */
export interface AvailableAction {
  action: ActionType;
  to: PermitStatus;
  requiresComment: boolean;
  label: string;
}

/** Every action the given role can take on the permit in its current status. */
export function getAvailableActions(permit: Permit, role: Role): AvailableAction[] {
  return TRANSITIONS.filter((t) => t.from === permit.status && t.role === role).map((t) => ({
    action: t.action,
    to: t.to,
    requiresComment: Boolean(t.requiresComment),
    label: t.label,
  }));
}

/** Thrown when an action is not allowed from the permit's current state. */
export class WorkflowError extends Error {
  constructor(
    message: string,
    /** HTTP-style status so the API layer can map it directly. */
    public readonly code: 400 | 403 | 409 = 409,
  ) {
    super(message);
    this.name = 'WorkflowError';
  }
}

export interface ApplyActionParams {
  permit: Permit;
  action: ActionType;
  role: Role;
  actor: string;
  comment?: string | null;
  /** Caller-supplied timestamp (ISO string) so the engine stays pure. */
  now: string;
}

export interface ApplyActionResult {
  /** The permit with its new status and updatedAt. The input is not mutated. */
  permit: Permit;
  /** The audit event describing the transition (without id — the store assigns it). */
  event: Omit<import('./types.js').AuditEvent, 'id'>;
}

/**
 * Apply an action to a permit, returning the updated permit and an audit event.
 *
 * Throws WorkflowError if the role is not allowed to take the action from the
 * permit's current status, or if a required comment is missing.
 */
export function applyAction(params: ApplyActionParams): ApplyActionResult {
  const { permit, action, role, actor, now } = params;
  const comment = params.comment?.trim() ? params.comment.trim() : null;

  const transition = TRANSITIONS.find(
    (t) => t.from === permit.status && t.action === action && t.role === role,
  );

  if (!transition) {
    // Distinguish "wrong role" from "wrong state" for a clearer error.
    const actionExistsForState = TRANSITIONS.some(
      (t) => t.from === permit.status && t.action === action,
    );
    if (actionExistsForState) {
      throw new WorkflowError(
        `A ${role.toLowerCase().replace('_', ' ')} cannot ${action} this permit.`,
        403,
      );
    }
    throw new WorkflowError(
      `Cannot ${action} a permit that is ${permit.status.replace('_', ' ').toLowerCase()}.`,
      409,
    );
  }

  if (transition.requiresComment && !comment) {
    throw new WorkflowError(`A comment is required to ${action} this permit.`, 400);
  }

  const updatedPermit: Permit = {
    ...permit,
    status: transition.to,
    updatedAt: now,
  };

  return {
    permit: updatedPermit,
    event: {
      permitId: permit.id,
      action,
      actorRole: role,
      actor,
      fromStatus: permit.status,
      toStatus: transition.to,
      comment,
      createdAt: now,
    },
  };
}

/** Expose the raw table for documentation / diagrams / tests. */
export function allTransitions(): ReadonlyArray<Transition> {
  return TRANSITIONS;
}
