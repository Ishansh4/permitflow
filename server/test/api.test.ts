/**
 * Integration tests for the REST API, driven through an in-memory database so
 * each test starts clean and nothing is written to disk.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';
import { createDatabase, type DB } from '../src/db/database.js';

let db: DB;
let app: Express;

const validPermit = {
  title: 'Swap breaker',
  description: 'Planned maintenance',
  location: 'Bay 7',
  workType: 'ELECTRICAL',
  riskLevel: 'HIGH',
  requestedBy: 'Tester',
  startDate: '2026-02-01',
  endDate: '2026-02-01',
};

beforeEach(() => {
  db = createDatabase(':memory:');
  // Fixed clock keeps timestamps deterministic.
  app = createApp(db, { now: () => '2026-01-01T00:00:00.000Z' });
});

async function createPermit(overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/permits')
    .send({ ...validPermit, ...overrides });
  return res;
}

describe('POST /api/permits', () => {
  it('creates a draft with a generated reference', async () => {
    const res = await createPermit();
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('DRAFT');
    expect(res.body.reference).toBe('PTW-00001');
    expect(res.body.id).toBeTruthy();
  });

  it('rejects an invalid work type', async () => {
    const res = await createPermit({ workType: 'MAGIC' });
    expect(res.status).toBe(400);
    expect(res.body.details.join(' ')).toContain('workType');
  });

  it('rejects an end date before the start date', async () => {
    const res = await createPermit({ startDate: '2026-02-10', endDate: '2026-02-01' });
    expect(res.status).toBe(400);
  });

  it('increments the reference per permit', async () => {
    await createPermit();
    const second = await createPermit();
    expect(second.body.reference).toBe('PTW-00002');
  });
});

describe('GET /api/permits', () => {
  it('lists permits and filters by status', async () => {
    await createPermit();
    const all = await request(app).get('/api/permits');
    expect(all.body).toHaveLength(1);

    const approved = await request(app).get('/api/permits?status=APPROVED');
    expect(approved.body).toHaveLength(0);

    const bad = await request(app).get('/api/permits?status=NONSENSE');
    expect(bad.status).toBe(400);
  });
});

describe('POST /api/permits/:id/actions', () => {
  it('walks the full approval chain and keeps an audit trail', async () => {
    const { body: permit } = await createPermit();
    const id = permit.id;

    const submit = await request(app)
      .post(`/api/permits/${id}/actions`)
      .send({ action: 'submit', role: 'REQUESTER', actor: 'Tester' });
    expect(submit.status).toBe(200);
    expect(submit.body.permit.status).toBe('PENDING_SUPERVISOR');
    // The action response carries the refreshed detail (history + actions),
    // so the client can update without a second request.
    expect(submit.body.history).toHaveLength(1);
    expect(Array.isArray(submit.body.availableActions)).toBe(true);

    await request(app)
      .post(`/api/permits/${id}/actions`)
      .send({ action: 'approve', role: 'SUPERVISOR', actor: 'Sup' });

    const safety = await request(app)
      .post(`/api/permits/${id}/actions`)
      .send({ action: 'approve', role: 'SAFETY_OFFICER', actor: 'Safety' });
    expect(safety.body.permit.status).toBe('APPROVED');

    const history = await request(app).get(`/api/permits/${id}/history`);
    expect(history.body).toHaveLength(3);
    expect(history.body.map((e: { action: string }) => e.action)).toEqual([
      'submit',
      'approve',
      'approve',
    ]);
  });

  it('refuses an approval from the wrong role (403)', async () => {
    const { body: permit } = await createPermit();
    await request(app)
      .post(`/api/permits/${permit.id}/actions`)
      .send({ action: 'submit', role: 'REQUESTER', actor: 'Tester' });

    const res = await request(app)
      .post(`/api/permits/${permit.id}/actions`)
      .send({ action: 'approve', role: 'REQUESTER', actor: 'Tester' });
    expect(res.status).toBe(403);
  });

  it('refuses an action that makes no sense for the state (409)', async () => {
    const { body: permit } = await createPermit();
    const res = await request(app)
      .post(`/api/permits/${permit.id}/actions`)
      .send({ action: 'close', role: 'REQUESTER', actor: 'Tester' });
    expect(res.status).toBe(409);
  });

  it('requires a comment to reject (400)', async () => {
    const { body: permit } = await createPermit();
    await request(app)
      .post(`/api/permits/${permit.id}/actions`)
      .send({ action: 'submit', role: 'REQUESTER', actor: 'Tester' });
    const res = await request(app)
      .post(`/api/permits/${permit.id}/actions`)
      .send({ action: 'reject', role: 'SUPERVISOR', actor: 'Sup' });
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/permits/:id', () => {
  it('edits a draft but refuses once submitted', async () => {
    const { body: permit } = await createPermit();
    const edit = await request(app)
      .patch(`/api/permits/${permit.id}`)
      .send({ ...validPermit, title: 'Updated title' });
    expect(edit.status).toBe(200);
    expect(edit.body.title).toBe('Updated title');

    await request(app)
      .post(`/api/permits/${permit.id}/actions`)
      .send({ action: 'submit', role: 'REQUESTER', actor: 'Tester' });

    const afterSubmit = await request(app)
      .patch(`/api/permits/${permit.id}`)
      .send({ ...validPermit, title: 'Too late' });
    expect(afterSubmit.status).toBe(409);
  });
});

describe('GET /api/permits/:id', () => {
  it('returns available actions for the given role', async () => {
    const { body: permit } = await createPermit();
    const res = await request(app).get(`/api/permits/${permit.id}?role=REQUESTER`);
    expect(res.status).toBe(200);
    const actions = res.body.availableActions.map((a: { action: string }) => a.action).sort();
    expect(actions).toEqual(['cancel', 'submit']);
  });

  it('404s for an unknown id', async () => {
    const res = await request(app).get('/api/permits/does-not-exist');
    expect(res.status).toBe(404);
  });
});
