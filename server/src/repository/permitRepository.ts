/**
 * Data access for permits and their audit trail.
 *
 * All SQL lives here; the rest of the app works with plain domain objects. The
 * row<->object mapping is explicit so the database schema and the TypeScript
 * types can evolve independently.
 */

import { randomUUID } from 'node:crypto';
import type { DB } from '../db/database.js';
import type {
  AuditEvent,
  Permit,
  PermitInput,
  PermitStatus,
} from '../domain/types.js';

interface PermitRow {
  id: string;
  reference: string;
  title: string;
  description: string;
  location: string;
  work_type: string;
  risk_level: string;
  requested_by: string;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface AuditRow {
  id: string;
  permit_id: string;
  action: string;
  actor_role: string;
  actor: string;
  from_status: string;
  to_status: string;
  comment: string | null;
  created_at: string;
}

function toPermit(row: PermitRow): Permit {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    description: row.description,
    location: row.location,
    workType: row.work_type as Permit['workType'],
    riskLevel: row.risk_level as Permit['riskLevel'],
    requestedBy: row.requested_by,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status as PermitStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toAuditEvent(row: AuditRow): AuditEvent {
  return {
    id: row.id,
    permitId: row.permit_id,
    action: row.action as AuditEvent['action'],
    actorRole: row.actor_role as AuditEvent['actorRole'],
    actor: row.actor,
    fromStatus: row.from_status as PermitStatus,
    toStatus: row.to_status as PermitStatus,
    comment: row.comment,
    createdAt: row.created_at,
  };
}

export class PermitRepository {
  constructor(private readonly db: DB) {}

  /** Generate the next PTW-xxxxx reference based on how many permits exist. */
  private nextReference(): string {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM permits').get() as { n: number };
    return `PTW-${String(row.n + 1).padStart(5, '0')}`;
  }

  list(status?: PermitStatus): Permit[] {
    const rows = status
      ? (this.db
          .prepare('SELECT * FROM permits WHERE status = ? ORDER BY created_at DESC')
          .all(status) as PermitRow[])
      : (this.db.prepare('SELECT * FROM permits ORDER BY created_at DESC').all() as PermitRow[]);
    return rows.map(toPermit);
  }

  findById(id: string): Permit | null {
    const row = this.db.prepare('SELECT * FROM permits WHERE id = ?').get(id) as
      | PermitRow
      | undefined;
    return row ? toPermit(row) : null;
  }

  create(input: PermitInput, now: string): Permit {
    const permit: Permit = {
      id: randomUUID(),
      reference: this.nextReference(),
      ...input,
      status: 'DRAFT',
      createdAt: now,
      updatedAt: now,
    };
    this.db
      .prepare(
        `INSERT INTO permits
          (id, reference, title, description, location, work_type, risk_level,
           requested_by, start_date, end_date, status, created_at, updated_at)
         VALUES
          (@id, @reference, @title, @description, @location, @workType, @riskLevel,
           @requestedBy, @startDate, @endDate, @status, @createdAt, @updatedAt)`,
      )
      .run({
        id: permit.id,
        reference: permit.reference,
        title: permit.title,
        description: permit.description,
        location: permit.location,
        workType: permit.workType,
        riskLevel: permit.riskLevel,
        requestedBy: permit.requestedBy,
        startDate: permit.startDate,
        endDate: permit.endDate,
        status: permit.status,
        createdAt: permit.createdAt,
        updatedAt: permit.updatedAt,
      });
    return permit;
  }

  /** Update the editable fields of a draft permit. */
  updateDraft(id: string, input: PermitInput, now: string): Permit | null {
    const existing = this.findById(id);
    if (!existing) return null;
    const updated: Permit = { ...existing, ...input, updatedAt: now };
    this.db
      .prepare(
        `UPDATE permits SET
          title = @title, description = @description, location = @location,
          work_type = @workType, risk_level = @riskLevel, requested_by = @requestedBy,
          start_date = @startDate, end_date = @endDate, updated_at = @updatedAt
         WHERE id = @id`,
      )
      .run({
        id,
        title: updated.title,
        description: updated.description,
        location: updated.location,
        workType: updated.workType,
        riskLevel: updated.riskLevel,
        requestedBy: updated.requestedBy,
        startDate: updated.startDate,
        endDate: updated.endDate,
        updatedAt: updated.updatedAt,
      });
    return updated;
  }

  /**
   * Persist a status change and its audit event in a single transaction, so a
   * permit's status and its history can never drift apart.
   */
  applyTransition(permit: Permit, event: Omit<AuditEvent, 'id'>): { permit: Permit; event: AuditEvent } {
    const stored: AuditEvent = { id: randomUUID(), ...event };
    const tx = this.db.transaction(() => {
      this.db
        .prepare('UPDATE permits SET status = ?, updated_at = ? WHERE id = ?')
        .run(permit.status, permit.updatedAt, permit.id);
      this.db
        .prepare(
          `INSERT INTO audit_events
            (id, permit_id, action, actor_role, actor, from_status, to_status, comment, created_at)
           VALUES (@id, @permitId, @action, @actorRole, @actor, @fromStatus, @toStatus, @comment, @createdAt)`,
        )
        .run(stored);
    });
    tx();
    return { permit, event: stored };
  }

  history(permitId: string): AuditEvent[] {
    const rows = this.db
      .prepare('SELECT * FROM audit_events WHERE permit_id = ? ORDER BY created_at ASC')
      .all(permitId) as AuditRow[];
    return rows.map(toAuditEvent);
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM permits').get() as { n: number };
    return row.n;
  }
}
