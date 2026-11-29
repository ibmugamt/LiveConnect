import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { AddressInfo } from 'net';
import { createApp } from '../app';
import { closeDb } from '../repositories/db';
import { ingestQuestionRows } from '../services/questionSync';

describe('API integration tests', () => {
  let tmpDir: string;
  let uploadDir: string;
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-api-test-'));
    uploadDir = path.join(tmpDir, 'uploads');
    fs.mkdirSync(uploadDir, { recursive: true });

    process.env.TEST_DATABASE_PATH = path.join(tmpDir, 'test.sqlite');
    process.env.TEST_UPLOAD_DIR = uploadDir;

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDb();
    delete process.env.TEST_DATABASE_PATH;
    delete process.env.TEST_UPLOAD_DIR;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test('GET /health and /api/health return readiness without secrets', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe('ok');
    expect(body.db).toBe('connected');
    expect(body).not.toHaveProperty('GOOGLE_APPS_SCRIPT_TOKEN');
  });

  test('POST /api/sessions rejects invalid URL, invalid file type, and spoofed PDF magic bytes', async () => {
    // Missing file
    const missingFd = new FormData();
    missingFd.append('title', 'Test');
    missingFd.append('googleFormUrl', 'https://docs.google.com/forms/d/e/test/viewform');
    const missingRes = await fetch(`${baseUrl}/api/sessions`, { method: 'POST', body: missingFd });
    expect(missingRes.status).toBe(400);

    // Spoofed PDF content (plain text renamed to .pdf)
    const spoofFd = new FormData();
    spoofFd.append('title', 'Test');
    spoofFd.append('googleFormUrl', 'https://docs.google.com/forms/d/e/test/viewform');
    spoofFd.append('presentation', new Blob(['NOT A PDF'], { type: 'application/pdf' }), 'fake.pdf');
    const spoofRes = await fetch(`${baseUrl}/api/sessions`, { method: 'POST', body: spoofFd });
    expect(spoofRes.status).toBe(400);
    const spoofBody = (await spoofRes.json()) as { error: { code: string } };
    expect(spoofBody.error.code).toBe('INVALID_FILE_CONTENT');

    // Localhost form URL rejected with valid PDF header
    const localFd = new FormData();
    localFd.append('title', 'Test');
    localFd.append('googleFormUrl', 'https://localhost:4000/form');
    localFd.append('presentation', new Blob(['%PDF-1.4 dummy'], { type: 'application/pdf' }), 'slides.pdf');
    const localRes = await fetch(`${baseUrl}/api/sessions`, { method: 'POST', body: localFd });
    expect(localRes.status).toBe(400);
    const localBody = (await localRes.json()) as { error: { code: string } };
    expect(localBody.error.code).toBe('INVALID_URL');

    // Ensure rejected uploads did not leave stray files behind
    expect(fs.readdirSync(uploadDir)).toHaveLength(0);
  });

  test('Full lifecycle: create PDF session, stream document with byte ranges, moderate questions, and end session', async () => {
    const pdfBytes = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n';
    const formUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSdemo123/viewform';

    const fd = new FormData();
    fd.append('title', 'Keynote 2026');
    fd.append('googleFormUrl', formUrl);
    fd.append('presentation', new Blob([pdfBytes], { type: 'application/pdf' }), 'keynote.pdf');

    const createRes = await fetch(`${baseUrl}/api/sessions`, { method: 'POST', body: fd });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      sessionId: string;
      title: string;
      formUrl: string;
      qrDataUrl: string;
      status: string;
    };
    expect(created.title).toBe('Keynote 2026');
    expect(created.formUrl).toBe(formUrl);
    expect(created.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);

    // Update page count
    const pcRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/pagecount`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageCount: 12 }),
    });
    expect(pcRes.status).toBe(200);

    // Get session metadata
    const getRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}`);
    expect(getRes.status).toBe(200);
    const session = (await getRes.json()) as { pageCount: number; qrDataUrl: string };
    expect(session.pageCount).toBe(12);
    expect(session.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);

    // Document full download & Range request
    const docRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/document`);
    expect(docRes.status).toBe(200);
    expect(docRes.headers.get('content-type')).toBe('application/pdf');
    expect(await docRes.text()).toBe(pdfBytes);

    const rangeRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/document`, {
      headers: { Range: 'bytes=0-4' },
    });
    expect(rangeRes.status).toBe(206);
    expect(await rangeRes.text()).toBe('%PDF-');

    const badRangeRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/document`, {
      headers: { Range: 'bytes=999999-1000000' },
    });
    expect(badRangeRes.status).toBe(416);

    // Ingest questions & verify moderation workflow
    ingestQuestionRows(created.sessionId, [
      { responseId: 'q1', questionText: 'What about offline mode?', submittedAt: '2026-11-29T10:00:00.000Z' },
      { responseId: 'q2', questionText: 'Spam text', submittedAt: '2026-11-29T10:05:00.000Z' },
    ]);

    const qListRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/questions?status=pending`);
    expect(qListRes.status).toBe(200);
    const qList = (await qListRes.json()) as {
      questions: Array<{ id: string; questionText: string; status: string }>;
      counts: { pending: number; approved: number; total: number };
    };
    expect(qList.questions).toHaveLength(2);
    expect(qList.counts.pending).toBe(2);

    // Approve first, hide second
    const approveRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/questions/${qList.questions[0].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'approved' }),
    });
    expect(approveRes.status).toBe(200);

    const hideRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/questions/${qList.questions[1].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'hidden' }),
    });
    expect(hideRes.status).toBe(200);

    const approvedListRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/questions?status=approved`);
    const approvedList = (await approvedListRes.json()) as {
      questions: Array<{ questionText: string }>;
      counts: { approved: number; hidden: number; pending: number };
    };
    expect(approvedList.questions).toHaveLength(1);
    expect(approvedList.questions[0].questionText).toBe('What about offline mode?');
    expect(approvedList.counts.approved).toBe(1);
    expect(approvedList.counts.hidden).toBe(1);
    expect(approvedList.counts.pending).toBe(0);

    // Filter using `since`
    const sinceRes = await fetch(
      `${baseUrl}/api/sessions/${created.sessionId}/questions?status=all&since=2026-11-29T10:01:00.000Z`
    );
    const sinceList = (await sinceRes.json()) as { questions: Array<{ questionText: string }> };
    expect(sinceList.questions).toHaveLength(1);
    expect(sinceList.questions[0].questionText).toBe('Spam text');

    // End session without cleanup keeps file
    const endRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/end`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cleanup: false }),
    });
    expect(endRes.status).toBe(200);
    expect(fs.readdirSync(uploadDir)).toHaveLength(1);

    // End session with explicit cleanup removes file
    const cleanupRes = await fetch(`${baseUrl}/api/sessions/${created.sessionId}/end`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cleanup: true }),
    });
    expect(cleanupRes.status).toBe(200);
    expect(fs.readdirSync(uploadDir)).toHaveLength(0);
  }, 15000);
});
