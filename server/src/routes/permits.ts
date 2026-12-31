/**
 * REST routes for permits.
 *
 *   GET    /api/permits            list (optional ?status=)
 *   POST   /api/permits            create a draft
 *   GET    /api/permits/:id        one permit, with its available actions for ?role=
 *   PATCH  /api/permits/:id        edit a draft
 *   GET    /api/permits/:id/history   the audit trail
 *   POST   /api/permits/:id/actions   apply a workflow action { action, role, actor, comment }
 */

import { Router } from 'express';
import type { PermitRepository } from '../repository/permitRepository.js';
import {
  PERMIT_STATUSES,
  RISK_LEVELS,
  ROLES,
  WORK_TYPES,
  type ActionType,
  type PermitInput,
  type PermitStatus,
  type Role,
} from '../domain/types.js';
import { applyAction, getAvailableActions, WorkflowError } from '../domain/workflow.js';

const ACTION_TYPES: ActionType[] = [
  'submit',
  'approve',
  'reject',
  'activate',
  'close',
  'cancel',
  'revise',
];

/** Validate the body of a create/update request, returning either the clean input or a list of errors. */
function parsePermitInput(body: unknown): { input?: PermitInput; errors: string[] } {
  const errors: string[] = [];
  const b = (body ?? {}) as Record<string, unknown>;

  const str = (field: string, max = 2000): string => {
    const v = b[field];
    if (typeof v !== 'string' || v.trim() === '') {
      errors.push(`"${field}" is required.`);
      return '';
    }
    if (v.length > max) errors.push(`"${field}" is too long.`);
    return v.trim();
  };

  const title = str('title', 120);
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  const location = str('location', 200);
  const requestedBy = str('requestedBy', 120);
  const startDate = str('startDate', 10);
  const endDate = str('endDate', 10);

  const workType = b.workType;
  if (!WORK_TYPES.includes(workType as never)) {
    errors.push(`"workType" must be one of: ${WORK_TYPES.join(', ')}.`);
  }
  const riskLevel = b.riskLevel;
  if (!RISK_LEVELS.includes(riskLevel as never)) {
    errors.push(`"riskLevel" must be one of: ${RISK_LEVELS.join(', ')}.`);
  }

  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  if (startDate && !dateRe.test(startDate)) errors.push('"startDate" must be YYYY-MM-DD.');
  if (endDate && !dateRe.test(endDate)) errors.push('"endDate" must be YYYY-MM-DD.');
  if (dateRe.test(startDate) && dateRe.test(endDate) && endDate < startDate) {
    errors.push('"endDate" cannot be before "startDate".');
  }

  if (errors.length > 0) return { errors };
  return {
    input: {
      title,
      description,
      location,
      workType: workType as PermitInput['workType'],
      riskLevel: riskLevel as PermitInput['riskLevel'],
      requestedBy,
      startDate,
      endDate,
    },
    errors,
  };
}

function parseRole(value: unknown): Role | null {
  return ROLES.includes(value as never) ? (value as Role) : null;
}

export function createPermitsRouter(repo: PermitRepository, now: () => string): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const status = req.query.status;
    if (status !== undefined && !PERMIT_STATUSES.includes(status as never)) {
      return res.status(400).json({ error: `Unknown status "${String(status)}".` });
    }
    return res.json(repo.list(status as PermitStatus | undefined));
  });

  router.post('/', (req, res) => {
    const { input, errors } = parsePermitInput(req.body);
    if (!input) return res.status(400).json({ error: 'Validation failed', details: errors });
    return res.status(201).json(repo.create(input, now()));
  });

  router.get('/:id', (req, res) => {
    const permit = repo.findById(req.params.id);
    if (!permit) return res.status(404).json({ error: 'Permit not found.' });

    const role = parseRole(req.query.role);
    return res.json({
      permit,
      availableActions: role ? getAvailableActions(permit, role) : [],
      history: repo.history(permit.id),
    });
  });

  router.patch('/:id', (req, res) => {
    const permit = repo.findById(req.params.id);
    if (!permit) return res.status(404).json({ error: 'Permit not found.' });
    if (permit.status !== 'DRAFT') {
      return res.status(409).json({ error: 'Only draft permits can be edited.' });
    }
    const { input, errors } = parsePermitInput(req.body);
    if (!input) return res.status(400).json({ error: 'Validation failed', details: errors });
    return res.json(repo.updateDraft(permit.id, input, now()));
  });

  router.get('/:id/history', (req, res) => {
    const permit = repo.findById(req.params.id);
    if (!permit) return res.status(404).json({ error: 'Permit not found.' });
    return res.json(repo.history(permit.id));
  });

  router.post('/:id/actions', (req, res) => {
    const permit = repo.findById(req.params.id);
    if (!permit) return res.status(404).json({ error: 'Permit not found.' });

    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = body.action;
    const role = parseRole(body.role);
    const actor = typeof body.actor === 'string' && body.actor.trim() ? body.actor.trim() : null;
    const comment = typeof body.comment === 'string' ? body.comment : null;

    if (!ACTION_TYPES.includes(action as never)) {
      return res.status(400).json({ error: `Unknown action "${String(action)}".` });
    }
    if (!role) return res.status(400).json({ error: 'A valid "role" is required.' });
    if (!actor) return res.status(400).json({ error: 'An "actor" name is required.' });

    try {
      const result = applyAction({
        permit,
        action: action as ActionType,
        role,
        actor,
        comment,
        now: now(),
      });
      const saved = repo.applyTransition(result.permit, result.event);
      // Return the full detail shape so the client can refresh in one round trip.
      return res.json({
        permit: saved.permit,
        availableActions: getAvailableActions(saved.permit, role),
        history: repo.history(saved.permit.id),
      });
    } catch (err) {
      if (err instanceof WorkflowError) {
        return res.status(err.code).json({ error: err.message });
      }
      throw err;
    }
  });

  return router;
}
