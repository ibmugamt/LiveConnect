import fetch from 'node-fetch';
import { URL } from 'url';
import { config } from '../config';
import { AppsScriptRow } from '../types';
import { z } from 'zod';

const rawRowSchema = z
  .object({
    responseId: z.union([z.string(), z.number()]).optional(),
    id: z.union([z.string(), z.number()]).optional(),
    questionText: z.string().optional(),
    question: z.string().optional(),
    attendeeName: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    submittedAt: z.string().nullable().optional(),
    timestamp: z.string().nullable().optional(),
  })
  .transform((row, ctx) => {
    const text = (row.questionText ?? row.question ?? '').trim();
    if (!text) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Row is missing non-empty questionText.',
      });
      return z.NEVER;
    }
    const rawId = row.responseId ?? row.id;
    const rawName = row.attendeeName ?? row.name;
    const rawTime = row.submittedAt ?? row.timestamp;
    return {
      responseId: rawId !== undefined && rawId !== null ? String(rawId).trim() || undefined : undefined,
      questionText: text,
      attendeeName: rawName ? String(rawName).trim() || undefined : undefined,
      submittedAt: rawTime ? String(rawTime).trim() || undefined : undefined,
    } satisfies AppsScriptRow;
  });

const responseSchema = z.union([
  z.array(rawRowSchema),
  z.object({ rows: z.array(rawRowSchema) }).transform((o) => o.rows),
  z.object({ questions: z.array(rawRowSchema) }).transform((o) => o.questions),
  z.object({ data: z.array(rawRowSchema) }).transform((o) => o.data),
]);

export function sanitizeSyncErrorMessage(raw: string): string {
  let msg = raw;
  if (config.GOOGLE_APPS_SCRIPT_TOKEN) {
    msg = msg.split(config.GOOGLE_APPS_SCRIPT_TOKEN).join('[REDACTED]');
  }
  if (config.GOOGLE_APPS_SCRIPT_URL) {
    msg = msg.split(config.GOOGLE_APPS_SCRIPT_URL).join('[APPS_SCRIPT_URL]');
  }
  msg = msg.replace(/([?&]token=)[^&\s]*/gi, '$1[REDACTED]');
  msg = msg.replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
  msg = msg.replace(/(token|key|secret|password|authorization)[=:]\s*[^\s&]+/gi, '$1=[REDACTED]');
  return msg.slice(0, 300);
}

export async function fetchAppsScriptRows(): Promise<AppsScriptRow[]> {
  const rawUrl = config.GOOGLE_APPS_SCRIPT_URL;
  if (!rawUrl) {
    throw new Error('GOOGLE_APPS_SCRIPT_URL is not configured on the server.');
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(rawUrl);
  } catch {
    throw new Error('Configured GOOGLE_APPS_SCRIPT_URL is not a valid URL.');
  }

  if (targetUrl.protocol !== 'https:') {
    throw new Error('Configured GOOGLE_APPS_SCRIPT_URL must use HTTPS.');
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (config.GOOGLE_APPS_SCRIPT_TOKEN) {
    // Google Apps Script web apps (doGet) do not expose custom HTTP headers,
    // so pass the token as a query parameter when not already present, plus Bearer header.
    if (!targetUrl.searchParams.has('token')) {
      targetUrl.searchParams.set('token', config.GOOGLE_APPS_SCRIPT_TOKEN);
    }
    headers['Authorization'] = `Bearer ${config.GOOGLE_APPS_SCRIPT_TOKEN}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(targetUrl.toString(), {
      headers,
      redirect: 'follow',
      signal: controller.signal as unknown as Parameters<typeof fetch>[1] extends { signal?: infer S } ? S : never,
    });

    if (!res.ok) {
      throw new Error(`Apps Script returned HTTP ${res.status}`);
    }

    const json = await res.json();
    const parsed = responseSchema.safeParse(json);

    if (!parsed.success) {
      throw new Error('Apps Script response does not match expected JSON array format.');
    }

    return parsed.data;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Timed out waiting for Apps Script response.');
    }
    const rawMsg = err instanceof Error ? err.message : String(err);
    throw new Error(sanitizeSyncErrorMessage(rawMsg));
  } finally {
    clearTimeout(timer);
  }
}
