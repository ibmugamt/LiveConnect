const BLOCKED_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]']);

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

export function validateFormUrlClient(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return 'Google Form responder URL is required.';

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return 'Enter a valid URL starting with https://.';
  }

  if (parsed.protocol !== 'https:') {
    return 'URL must start with https://.';
  }

  if (parsed.username || parsed.password) {
    return 'URL must not contain embedded credentials.';
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(host) || PRIVATE_RANGES.some((re) => re.test(host))) {
    return 'URL must be publicly reachable by attendees (localhost and private addresses are not allowed).';
  }

  const isGoogle =
    host === 'docs.google.com' || host === 'forms.gle' || host.endsWith('.google.com');
  if (!isGoogle) {
    return 'Expected a Google Forms URL (docs.google.com or forms.gle).';
  }

  return null;
}

