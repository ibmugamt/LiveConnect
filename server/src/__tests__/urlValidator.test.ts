import { validateGoogleFormUrl } from '../services/urlValidator';

describe('validateGoogleFormUrl', () => {
  test('accepts a valid Google Forms responder URL', () => {
    const result = validateGoogleFormUrl(
      'https://docs.google.com/forms/d/e/1FAIpQLSexample/viewform'
    );
    expect(result.valid).toBe(true);
  });

  test('accepts forms.gle short URL', () => {
    const result = validateGoogleFormUrl('https://forms.gle/abc123');
    expect(result.valid).toBe(true);
  });

  test('rejects http (not https)', () => {
    const result = validateGoogleFormUrl(
      'http://docs.google.com/forms/d/e/1FAIpQLSexample/viewform'
    );
    expect(result.valid).toBe(false);
    expect(result.message).toMatch(/HTTPS/i);
  });

  test('rejects localhost and loopback addresses', () => {
    expect(validateGoogleFormUrl('https://localhost:3000/form').valid).toBe(false);
    expect(validateGoogleFormUrl('https://127.0.0.1/form').valid).toBe(false);
    expect(validateGoogleFormUrl('https://[::1]/form').valid).toBe(false);
  });

  test('rejects private and link-local IPs', () => {
    expect(validateGoogleFormUrl('https://192.168.1.1/form').valid).toBe(false);
    expect(validateGoogleFormUrl('https://10.0.0.5/form').valid).toBe(false);
    expect(validateGoogleFormUrl('https://172.16.0.1/form').valid).toBe(false);
    expect(validateGoogleFormUrl('https://169.254.169.254/form').valid).toBe(false);
  });

  test('rejects non-Google and lookalike spoofed domains', () => {
    expect(validateGoogleFormUrl('https://example.com/form').valid).toBe(false);
    expect(validateGoogleFormUrl('https://evil-google.com/forms/viewform').valid).toBe(false);
    expect(validateGoogleFormUrl('https://forms.gle.attacker.com/abc').valid).toBe(false);
  });

  test('rejects URLs with embedded credentials', () => {
    const result = validateGoogleFormUrl('https://user:pass@docs.google.com/forms/d/e/123/viewform');
    expect(result.valid).toBe(false);
  });

  test('rejects malformed URL', () => {
    const result = validateGoogleFormUrl('not-a-url');
    expect(result.valid).toBe(false);
  });
});
