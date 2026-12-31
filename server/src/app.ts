/**
 * Express application factory.
 *
 * Kept separate from server.ts so tests can build an app around an in-memory
 * database without ever opening a port.
 */

import cors from 'cors';
import express, { type Express } from 'express';
import type { DB } from './db/database.js';
import { PermitRepository } from './repository/permitRepository.js';
import { createPermitsRouter } from './routes/permits.js';
import { WORK_TYPES, RISK_LEVELS, ROLES, PERMIT_STATUSES } from './domain/types.js';
import { allTransitions } from './domain/workflow.js';

export interface AppOptions {
  /** Injectable clock so tests get deterministic timestamps. Defaults to the real clock. */
  now?: () => string;
}

export function createApp(db: DB, options: AppOptions = {}): Express {
  const now = options.now ?? (() => new Date().toISOString());
  const repo = new PermitRepository(db);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  // Static metadata the UI uses to populate dropdowns and render the lifecycle.
  app.get('/api/meta', (_req, res) => {
    res.json({
      workTypes: WORK_TYPES,
      riskLevels: RISK_LEVELS,
      roles: ROLES,
      statuses: PERMIT_STATUSES,
      transitions: allTransitions(),
    });
  });

  app.use('/api/permits', createPermitsRouter(repo, now));

  return app;
}
