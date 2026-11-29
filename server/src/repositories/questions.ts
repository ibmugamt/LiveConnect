import { getDb } from './db';
import { Question, QuestionStatus, SyncState } from '../types';

export interface QuestionCounts {
  pending: number;
  approved: number;
  hidden: number;
  answered: number;
  total: number;
}

function rowToQuestion(row: Record<string, unknown>): Question {
  return {
    id: row.id as string,
    sessionId: row.session_id as string,
    sourceResponseId: (row.source_response_id as string | null) ?? null,
    dedupeKey: row.dedupe_key as string,
    questionText: row.question_text as string,
    attendeeName: (row.attendee_name as string | null) ?? null,
    submittedAt: (row.submitted_at as string | null) ?? null,
    status: row.status as QuestionStatus,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

export function insertOrIgnoreQuestion(q: Question): boolean {
  const db = getDb();
  const result = db.prepare(`
    INSERT OR IGNORE INTO questions
      (id, session_id, source_response_id, dedupe_key, question_text,
       attendee_name, submitted_at, status, created_at, updated_at)
    VALUES
      (@id, @sessionId, @sourceResponseId, @dedupeKey, @questionText,
       @attendeeName, @submittedAt, @status, @createdAt, @updatedAt)
  `).run({
    id: q.id,
    sessionId: q.sessionId,
    sourceResponseId: q.sourceResponseId,
    dedupeKey: q.dedupeKey,
    questionText: q.questionText,
    attendeeName: q.attendeeName,
    submittedAt: q.submittedAt,
    status: q.status,
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  });
  return result.changes > 0;
}

export function getQuestions(sessionId: string, status?: string, since?: string): Question[] {
  const db = getDb();
  const conditions = ['session_id = ?'];
  const params: unknown[] = [sessionId];

  if (status && status !== 'all') {
    conditions.push('status = ?');
    params.push(status);
  }

  if (since) {
    conditions.push('COALESCE(submitted_at, created_at) > ?');
    params.push(since);
  }

  const sql = `SELECT * FROM questions WHERE ${conditions.join(' AND ')} ORDER BY COALESCE(submitted_at, created_at) ASC, created_at ASC`;
  const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
  return rows.map(rowToQuestion);
}

export function updateQuestionStatus(id: string, sessionId: string, status: QuestionStatus): Question | null {
  const db = getDb();
  const now = new Date().toISOString();
  const res = db
    .prepare('UPDATE questions SET status = ?, updated_at = ? WHERE id = ? AND session_id = ?')
    .run(status, now, id, sessionId);
  if (res.changes === 0) return null;

  const row = db
    .prepare('SELECT * FROM questions WHERE id = ? AND session_id = ?')
    .get(id, sessionId) as Record<string, unknown> | undefined;
  return row ? rowToQuestion(row) : null;
}

export function getQuestionCounts(sessionId: string): QuestionCounts {
  const db = getDb();
  const rows = db
    .prepare('SELECT status, COUNT(*) as c FROM questions WHERE session_id = ? GROUP BY status')
    .all(sessionId) as Array<{ status: QuestionStatus; c: number }>;

  const counts: QuestionCounts = {
    pending: 0,
    approved: 0,
    hidden: 0,
    answered: 0,
    total: 0,
  };

  for (const r of rows) {
    if (r.status in counts) {
      counts[r.status] = r.c;
    }
    counts.total += r.c;
  }
  return counts;
}

function rowToSyncState(row: Record<string, unknown>): SyncState {
  return {
    sessionId: row.session_id as string,
    lastAttemptAt: (row.last_attempt_at as string | null) ?? null,
    lastSuccessAt: (row.last_success_at as string | null) ?? null,
    lastError: (row.last_error as string | null) ?? null,
    lastReceivedCount: row.last_received_count as number,
    lastInsertedCount: row.last_inserted_count as number,
  };
}

export function upsertSyncState(state: SyncState): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO sync_state
      (session_id, last_attempt_at, last_success_at, last_error, last_received_count, last_inserted_count)
    VALUES
      (@sessionId, @lastAttemptAt, @lastSuccessAt, @lastError, @lastReceivedCount, @lastInsertedCount)
    ON CONFLICT(session_id) DO UPDATE SET
      last_attempt_at = excluded.last_attempt_at,
      last_success_at = excluded.last_success_at,
      last_error = excluded.last_error,
      last_received_count = excluded.last_received_count,
      last_inserted_count = excluded.last_inserted_count
  `).run({
    sessionId: state.sessionId,
    lastAttemptAt: state.lastAttemptAt,
    lastSuccessAt: state.lastSuccessAt,
    lastError: state.lastError,
    lastReceivedCount: state.lastReceivedCount,
    lastInsertedCount: state.lastInsertedCount,
  });
}

export function getSyncState(sessionId: string): SyncState | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM sync_state WHERE session_id = ?').get(sessionId) as Record<string, unknown> | undefined;
  return row ? rowToSyncState(row) : null;
}
