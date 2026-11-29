import { getDb } from './db';
import { Session } from '../types';

function rowToSession(row: Record<string, unknown>): Session {
  return {
    id: row.id as string,
    title: row.title as string,
    originalFileName: row.original_file_name as string,
    originalFileType: row.original_file_type as 'pdf' | 'pptx',
    storedFilePath: row.stored_file_path as string,
    pdfFilePath: row.pdf_file_path as string,
    pageCount: row.page_count as number,
    googleFormUrl: row.google_form_url as string,
    createdAt: row.created_at as string,
    endedAt: (row.ended_at as string | null) ?? null,
  };
}

export function createSession(session: Session): Session {
  const db = getDb();
  db.prepare(`
    INSERT INTO sessions
      (id, title, original_file_name, original_file_type, stored_file_path,
       pdf_file_path, page_count, google_form_url, created_at, ended_at)
    VALUES
      (@id, @title, @originalFileName, @originalFileType, @storedFilePath,
       @pdfFilePath, @pageCount, @googleFormUrl, @createdAt, @endedAt)
  `).run({
    id: session.id,
    title: session.title,
    originalFileName: session.originalFileName,
    originalFileType: session.originalFileType,
    storedFilePath: session.storedFilePath,
    pdfFilePath: session.pdfFilePath,
    pageCount: session.pageCount,
    googleFormUrl: session.googleFormUrl,
    createdAt: session.createdAt,
    endedAt: session.endedAt,
  });
  return session;
}

export function getSessionById(id: string): Session | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToSession(row) : null;
}

export function updateSessionPageCount(id: string, pageCount: number): void {
  const db = getDb();
  db.prepare('UPDATE sessions SET page_count = ? WHERE id = ?').run(pageCount, id);
}

export function endSession(id: string, endedAt: string): void {
  const db = getDb();
  db.prepare('UPDATE sessions SET ended_at = ? WHERE id = ?').run(endedAt, id);
}

export function listSessions(): Session[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM sessions ORDER BY created_at DESC').all() as Record<string, unknown>[];
  return rows.map(rowToSession);
}

