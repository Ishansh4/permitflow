/**
 * Seed the database with a handful of demo permits spread across the lifecycle,
 * so the app has something to show on first run.
 *
 * Permits are driven through the real workflow engine rather than inserted at a
 * fixed status, so every seeded permit comes with a believable audit trail.
 */

import { createDatabase, type DB } from './database.js';
import { PermitRepository } from '../repository/permitRepository.js';
import { applyAction } from '../domain/workflow.js';
import type { ActionType, PermitInput, Role } from '../domain/types.js';

interface Step {
  action: ActionType;
  role: Role;
  actor: string;
  comment?: string;
}

interface SeedSpec {
  input: PermitInput;
  steps: Step[];
  /** Days ago the permit was created, for a realistic spread of dates. */
  createdDaysAgo: number;
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const SPECS: SeedSpec[] = [
  {
    createdDaysAgo: 1,
    input: {
      title: 'Replace isolator on Feeder 3',
      description: 'Routine replacement of a worn isolator switch during a planned outage window.',
      location: 'Substation B — Bay 3',
      workType: 'ELECTRICAL',
      riskLevel: 'HIGH',
      requestedBy: 'Priya N.',
      startDate: isoDaysFromNow(3),
      endDate: isoDaysFromNow(3),
    },
    steps: [{ action: 'submit', role: 'REQUESTER', actor: 'Priya N.' }],
  },
  {
    createdDaysAgo: 2,
    input: {
      title: 'Weld support bracket in pump house',
      description: 'Hot work to reinforce a cracked pipe support. Fire watch to be posted.',
      location: 'Pump House 2',
      workType: 'HOT_WORK',
      riskLevel: 'HIGH',
      requestedBy: 'Marcus Lee',
      startDate: isoDaysFromNow(1),
      endDate: isoDaysFromNow(1),
    },
    steps: [
      { action: 'submit', role: 'REQUESTER', actor: 'Marcus Lee' },
      { action: 'approve', role: 'SUPERVISOR', actor: 'D. Okonkwo' },
    ],
  },
  {
    createdDaysAgo: 4,
    input: {
      title: 'Inspect rooftop HVAC unit',
      description: 'Scheduled inspection requiring access above 3 m. Harness and anchor points checked.',
      location: 'Admin Block — Roof',
      workType: 'WORKING_AT_HEIGHT',
      riskLevel: 'MEDIUM',
      requestedBy: 'Sara Qadir',
      startDate: isoDaysFromNow(2),
      endDate: isoDaysFromNow(2),
    },
    steps: [
      { action: 'submit', role: 'REQUESTER', actor: 'Sara Qadir' },
      { action: 'approve', role: 'SUPERVISOR', actor: 'D. Okonkwo' },
      { action: 'approve', role: 'SAFETY_OFFICER', actor: 'H. Alvarez' },
    ],
  },
  {
    createdDaysAgo: 6,
    input: {
      title: 'Clean sump in confined tank',
      description: 'Entry into a confined space for sludge removal. Gas testing and standby person required.',
      location: 'Effluent Tank T-12',
      workType: 'CONFINED_SPACE',
      riskLevel: 'HIGH',
      requestedBy: 'Marcus Lee',
      startDate: isoDaysFromNow(5),
      endDate: isoDaysFromNow(6),
    },
    steps: [
      { action: 'submit', role: 'REQUESTER', actor: 'Marcus Lee' },
      { action: 'approve', role: 'SUPERVISOR', actor: 'D. Okonkwo' },
      {
        action: 'reject',
        role: 'SAFETY_OFFICER',
        actor: 'H. Alvarez',
        comment: 'Gas-test certificate missing. Resubmit with atmospheric readings attached.',
      },
    ],
  },
  {
    createdDaysAgo: 8,
    input: {
      title: 'Trench for new cable run',
      description: 'Excavation along the north perimeter for a new LV cable. Utilities located and marked.',
      location: 'North Perimeter',
      workType: 'EXCAVATION',
      riskLevel: 'MEDIUM',
      requestedBy: 'Priya N.',
      startDate: isoDaysFromNow(-2),
      endDate: isoDaysFromNow(1),
    },
    steps: [
      { action: 'submit', role: 'REQUESTER', actor: 'Priya N.' },
      { action: 'approve', role: 'SUPERVISOR', actor: 'D. Okonkwo' },
      { action: 'approve', role: 'SAFETY_OFFICER', actor: 'H. Alvarez' },
      { action: 'activate', role: 'REQUESTER', actor: 'Priya N.' },
    ],
  },
  {
    createdDaysAgo: 14,
    input: {
      title: 'Replace light fittings in Workshop 1',
      description: 'General maintenance — swap failed fittings for LED units.',
      location: 'Workshop 1',
      workType: 'GENERAL',
      riskLevel: 'LOW',
      requestedBy: 'Sara Qadir',
      startDate: isoDaysFromNow(-10),
      endDate: isoDaysFromNow(-9),
    },
    steps: [
      { action: 'submit', role: 'REQUESTER', actor: 'Sara Qadir' },
      { action: 'approve', role: 'SUPERVISOR', actor: 'D. Okonkwo' },
      { action: 'approve', role: 'SAFETY_OFFICER', actor: 'H. Alvarez' },
      { action: 'activate', role: 'REQUESTER', actor: 'Sara Qadir' },
      { action: 'close', role: 'REQUESTER', actor: 'Sara Qadir', comment: 'Work completed and area handed back.' },
    ],
  },
];

export function seed(db: DB): void {
  const repo = new PermitRepository(db);
  for (const spec of SPECS) {
    const createdAt = new Date();
    createdAt.setUTCDate(createdAt.getUTCDate() - spec.createdDaysAgo);
    let permit = repo.create(spec.input, createdAt.toISOString());

    // Walk the workflow steps, advancing the timestamp a little each time.
    let t = createdAt.getTime();
    for (const step of spec.steps) {
      t += 1000 * 60 * 30; // +30 minutes per step
      const nowIso = new Date(t).toISOString();
      const result = applyAction({
        permit,
        action: step.action,
        role: step.role,
        actor: step.actor,
        comment: step.comment ?? null,
        now: nowIso,
      });
      const saved = repo.applyTransition(result.permit, result.event);
      permit = saved.permit;
    }
  }
}

// Allow running directly: `npm run seed`.
const invokedDirectly = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (invokedDirectly) {
  const path = process.env.DB_PATH ?? 'permitflow.db';
  const db = createDatabase(path);
  seed(db);
  console.log(`Seeded demo permits into ${path}.`);
}
