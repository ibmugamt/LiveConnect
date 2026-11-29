import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { fetchAppsScriptRows, sanitizeSyncErrorMessage } from './googleSheets';
import { insertOrIgnoreQuestion, upsertSyncState, getSyncState } from '../repositories/questions';
import { AppsScriptRow, Question, SyncState } from '../types';

export function normalizeQuestionText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export function normalizeTimestamp(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return parsed.toISOString();
}

export function makeDedupeKey(row: AppsScriptRow): string {
  if (row.responseId && row.responseId.trim()) {
    return `rid:${row.responseId.trim()}`;
  }
  const normalizedText = normalizeQuestionText(row.questionText).toLowerCase();
  const normalizedTime = normalizeTimestamp(row.submittedAt) ?? '';
  const normalizedName = row.attendeeName ? normalizeQuestionText(row.attendeeName).toLowerCase() : '';
  const hash = crypto
    .createHash('sha256')
    .update(`${normalizedText}|${normalizedTime}|${normalizedName}`)
    .digest('hex')
    .slice(0, 32);
  return `hash:${hash}`;
}

export function ingestQuestionRows(
  sessionId: string,
  rows: AppsScriptRow[],
  now: string = new Date().toISOString()
): { received: number; inserted: number; updated: number; skipped: number } {
  let inserted = 0;
  let skipped = 0;

  for (const row of rows) {
    const cleanText = normalizeQuestionText(row.questionText);
    if (!cleanText) {
      skipped++;
      continue;
    }

    const dedupeKey = makeDedupeKey(row);
    const question: Question = {
      id: uuidv4(),
      sessionId,
      sourceResponseId: row.responseId ? row.responseId.trim() : null,
      dedupeKey,
      questionText: cleanText,
      attendeeName: row.attendeeName ? normalizeQuestionText(row.attendeeName) : null,
      submittedAt: normalizeTimestamp(row.submittedAt),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    // INSERT OR IGNORE preserves existing speaker moderation status on later syncs
    const wasInserted = insertOrIgnoreQuestion(question);
    if (wasInserted) inserted++;
    else skipped++;
  }

  return { received: rows.length, inserted, updated: 0, skipped };
}

export async function syncQuestions(sessionId: string): Promise<{
  received: number;
  inserted: number;
  updated: number;
  skipped: number;
  syncState: SyncState;
}> {
  const now = new Date().toISOString();

  try {
    const rows = await fetchAppsScriptRows();
    const counts = ingestQuestionRows(sessionId, rows, now);

    const syncState: SyncState = {
      sessionId,
      lastAttemptAt: now,
      lastSuccessAt: now,
      lastError: null,
      lastReceivedCount: counts.received,
      lastInsertedCount: counts.inserted,
    };
    upsertSyncState(syncState);

    return { ...counts, syncState };
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const safeError = sanitizeSyncErrorMessage(rawMsg);

    const existing = getSyncState(sessionId);
    const syncState: SyncState = {
      sessionId,
      lastAttemptAt: now,
      lastSuccessAt: existing?.lastSuccessAt ?? null,
      lastError: safeError,
      lastReceivedCount: 0,
      lastInsertedCount: 0,
    };
    upsertSyncState(syncState);
    throw new Error(safeError);
  }
}
