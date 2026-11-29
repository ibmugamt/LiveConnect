import fs from 'fs';
import os from 'os';
import path from 'path';
import { getDb, closeDb } from '../repositories/db';
import { createSession } from '../repositories/sessions';
import { getQuestions, updateQuestionStatus } from '../repositories/questions';
import { ingestQuestionRows, makeDedupeKey, normalizeQuestionText } from '../services/questionSync';
import { sanitizeSyncErrorMessage } from '../services/googleSheets';

describe('questionSync & moderation', () => {
  let tmpDir: string;
  const sessionId = 'test-session-sync-1';

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-sync-test-'));
    const dbPath = path.join(tmpDir, 'test.sqlite');
    process.env.TEST_DATABASE_PATH = dbPath;
    getDb(dbPath);
    createSession({
      id: sessionId,
      title: 'Test Talk',
      originalFileName: 'slides.pdf',
      originalFileType: 'pdf',
      storedFilePath: path.join(tmpDir, 'slides.pdf'),
      pdfFilePath: path.join(tmpDir, 'slides.pdf'),
      pageCount: 5,
      googleFormUrl: 'https://docs.google.com/forms/d/e/test/viewform',
      createdAt: new Date().toISOString(),
      endedAt: null,
    });
  });

  afterEach(() => {
    closeDb();
    delete process.env.TEST_DATABASE_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test('normalizes extra whitespace in question text', () => {
    expect(normalizeQuestionText('  How   does   this\nwork?  ')).toBe('How does this work?');
  });

  test('builds stable dedupe keys with or without responseId', () => {
    expect(makeDedupeKey({ responseId: 'row-2', questionText: 'Hi' })).toBe('rid:row-2');

    const k1 = makeDedupeKey({
      questionText: '  How does it scale? ',
      attendeeName: 'Alice',
      submittedAt: '2026-11-29T10:00:00Z',
    });
    const k2 = makeDedupeKey({
      questionText: 'how does it scale?',
      attendeeName: 'alice',
      submittedAt: '2026-11-29T10:00:00.000Z',
    });
    expect(k1).toBe(k2);
    expect(k1.startsWith('hash:')).toBe(true);
  });

  test('ingests new questions as pending, deduplicates repeats, and preserves moderation status', () => {
    const first = ingestQuestionRows(sessionId, [
      { responseId: 'r1', questionText: 'First   question?', attendeeName: '  Bob ', submittedAt: '2026-11-29T10:00:00Z' },
      { questionText: 'Second question without ID', submittedAt: '2026-11-29T10:01:00Z' },
    ]);
    expect(first).toEqual({ received: 2, inserted: 2, updated: 0, skipped: 0 });

    const allBefore = getQuestions(sessionId, 'all');
    expect(allBefore).toHaveLength(2);
    expect(allBefore.every((q) => q.status === 'pending')).toBe(true);
    expect(allBefore[0].questionText).toBe('First question?');
    expect(allBefore[0].attendeeName).toBe('Bob');

    // Speaker approves first and hides second
    const approved = updateQuestionStatus(allBefore[0].id, sessionId, 'approved');
    const hidden = updateQuestionStatus(allBefore[1].id, sessionId, 'hidden');
    expect(approved?.status).toBe('approved');
    expect(hidden?.status).toBe('hidden');

    // Re-syncing the same rows + 1 new row must skip duplicates and NOT overwrite moderation state
    const second = ingestQuestionRows(sessionId, [
      { responseId: 'r1', questionText: 'First question?', attendeeName: 'Bob', submittedAt: '2026-11-29T10:00:00Z' },
      { questionText: 'Second question without ID', submittedAt: '2026-11-29T10:01:00Z' },
      { responseId: 'r3', questionText: 'Third question?', submittedAt: '2026-11-29T10:02:00Z' },
    ]);
    expect(second).toEqual({ received: 3, inserted: 1, updated: 0, skipped: 2 });

    expect(getQuestions(sessionId, 'approved')).toHaveLength(1);
    expect(getQuestions(sessionId, 'hidden')).toHaveLength(1);
    expect(getQuestions(sessionId, 'pending')).toHaveLength(1);
  });

  test('redacts tokens and authorization details from error messages', () => {
    const raw = 'Fetch failed for https://script.google.com/macros/s/abc/exec?token=secret123 Bearer mytok99';
    const sanitized = sanitizeSyncErrorMessage(raw);
    expect(sanitized).not.toContain('secret123');
    expect(sanitized).not.toContain('mytok99');
    expect(sanitized).toContain('[REDACTED]');
  });
});
