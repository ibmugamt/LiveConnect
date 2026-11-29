import { URL } from 'url';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

const PRIVATE_RANGES = [
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^127\./,
  /^fc00:/i,
  /^fd/i,
  /^fe80:/i,
];

export function validateGoogleFormUrl(raw: string): { valid: boolean; message?: string } {
  const trimmed = raw.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { valid: false, message: 'The URL is not valid.' };
  }

  if (url.protocol !== 'https:') {
    return { valid: false, message: 'The Google Form URL must use HTTPS.' };
  }

  if (url.username || url.password) {
    return { valid: false, message: 'The URL must not contain embedded credentials.' };
  }

  const host = url.hostname.toLowerCase();

  if (BLOCKED_HOSTNAMES.has(host)) {
    return { valid: false, message: 'The URL must not point to localhost or loopback.' };
  }

  for (const pattern of PRIVATE_RANGES) {
    if (pattern.test(host)) {
      return { valid: false, message: 'The URL must not point to a private or link-local address.' };
    }
  }

  const isGoogleFormsHost =
    host === 'docs.google.com' ||
    host === 'forms.gle' ||
    host.endsWith('.google.com');

  if (!isGoogleFormsHost) {
    return {
      valid: false,
      message: 'The URL does not appear to be a Google Forms responder URL (expected docs.google.com or forms.gle).',
    };
  }

  return { valid: true };
}
