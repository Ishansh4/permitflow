/**
 * Unit tests for the pure workflow engine. These never touch the database.
 */

import { describe, expect, it } from 'vitest';
import {
  applyAction,
  getAvailableActions,
  isTerminal,
  WorkflowError,
} from '../src/domain/workflow.js';
import type { Permit, PermitStatus, Role } from '../src/domain/types.js';

const NOW = '2026-01-01T00:00:00.000Z';

function permitAt(status: PermitStatus): Permit {
  return {
    id: 'p1',
    reference: 'PTW-00001',
    title: 'Test permit',
    description: '',
    location: 'Bay 1',
    workType: 'ELECTRICAL',
    riskLevel: 'HIGH',
    requestedBy: 'Tester',
    startDate: '2026-01-02',
    endDate: '2026-01-02',
    status,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function act(status: PermitStatus, action: Parameters<typeof applyAction>[0]['action'], role: Role, comment?: string) {
  return applyAction({ permit: permitAt(status), action, role, actor: 'Tester', comment, now: NOW });
}

describe('getAvailableActions', () => {
  it('lets a requester submit or cancel a draft', () => {
    const actions = getAvailableActions(permitAt('DRAFT'), 'REQUESTER').map((a) => a.action);
    expect(actions.sort()).toEqual(['cancel', 'submit']);
  });

  it('offers a supervisor nothing on a draft', () => {
    expect(getAvailableActions(permitAt('DRAFT'), 'SUPERVISOR')).toEqual([]);
  });

  it('offers the safety officer nothing while it still awaits the supervisor', () => {
    expect(getAvailableActions(permitAt('PENDING_SUPERVISOR'), 'SAFETY_OFFICER')).toEqual([]);
  });

  it('offers no actions in terminal states', () => {
    for (const role of ['REQUESTER', 'SUPERVISOR', 'SAFETY_OFFICER'] as Role[]) {
      expect(getAvailableActions(permitAt('CLOSED'), role)).toEqual([]);
      expect(getAvailableActions(permitAt('CANCELLED'), role)).toEqual([]);
    }
  });
});

describe('the happy path', () => {
  it('runs draft -> supervisor -> safety -> approved -> active -> closed', () => {
    expect(act('DRAFT', 'submit', 'REQUESTER').permit.status).toBe('PENDING_SUPERVISOR');
    expect(act('PENDING_SUPERVISOR', 'approve', 'SUPERVISOR').permit.status).toBe('PENDING_SAFETY');
    expect(act('PENDING_SAFETY', 'approve', 'SAFETY_OFFICER').permit.status).toBe('APPROVED');
    expect(act('APPROVED', 'activate', 'REQUESTER').permit.status).toBe('ACTIVE');
    expect(act('ACTIVE', 'close', 'REQUESTER').permit.status).toBe('CLOSED');
  });

  it('records an audit event for each transition', () => {
    const { event } = act('PENDING_SUPERVISOR', 'approve', 'SUPERVISOR');
    expect(event).toMatchObject({
      permitId: 'p1',
      action: 'approve',
      actorRole: 'SUPERVISOR',
      fromStatus: 'PENDING_SUPERVISOR',
      toStatus: 'PENDING_SAFETY',
      createdAt: NOW,
    });
  });

  it('does not mutate the input permit', () => {
    const permit = permitAt('DRAFT');
    applyAction({ permit, action: 'submit', role: 'REQUESTER', actor: 'Tester', now: NOW });
    expect(permit.status).toBe('DRAFT');
  });
});

describe('rejection and revision', () => {
  it('a supervisor can reject with a comment', () => {
    const { permit, event } = act('PENDING_SUPERVISOR', 'reject', 'SUPERVISOR', 'Not safe yet');
    expect(permit.status).toBe('REJECTED');
    expect(event.comment).toBe('Not safe yet');
  });

  it('requires a comment to reject', () => {
    expect(() => act('PENDING_SAFETY', 'reject', 'SAFETY_OFFICER')).toThrowError(WorkflowError);
    try {
      act('PENDING_SAFETY', 'reject', 'SAFETY_OFFICER');
    } catch (e) {
      expect((e as WorkflowError).code).toBe(400);
    }
  });

  it('a rejected permit can be revised back to draft', () => {
    expect(act('REJECTED', 'revise', 'REQUESTER').permit.status).toBe('DRAFT');
  });
});

describe('guards', () => {
  it('rejects the wrong role with a 403', () => {
    try {
      act('PENDING_SUPERVISOR', 'approve', 'REQUESTER');
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(WorkflowError);
      expect((e as WorkflowError).code).toBe(403);
    }
  });

  it('rejects an action that makes no sense for the state with a 409', () => {
    try {
      act('DRAFT', 'approve', 'SUPERVISOR');
      throw new Error('should have thrown');
    } catch (e) {
      expect((e as WorkflowError).code).toBe(409);
    }
  });

  it('the safety officer cannot approve before the supervisor has', () => {
    expect(() => act('PENDING_SUPERVISOR', 'approve', 'SAFETY_OFFICER')).toThrowError(WorkflowError);
  });
});

describe('isTerminal', () => {
  it('is true only for CLOSED and CANCELLED', () => {
    expect(isTerminal('CLOSED')).toBe(true);
    expect(isTerminal('CANCELLED')).toBe(true);
    expect(isTerminal('ACTIVE')).toBe(false);
    expect(isTerminal('DRAFT')).toBe(false);
  });
});
