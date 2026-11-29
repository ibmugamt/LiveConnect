// URL validator tests
import { validateGoogleFormUrl } from '../services/urlValidator';

describe('validateGoogleFormUrl', () => {
  test('accepts a valid Google Forms URL', () => {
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

  test('rejects localhost URL', () => {
    const result = validateGoogleFormUrl('https://localhost:3000/form');
    expect(result.valid).toBe(false);
    expect(result.message).toMatch(/localhost/i);
  });

  test('rejects private IP', () => {
    const result = validateGoogleFormUrl('https://192.168.1.1/form');
    expect(result.valid).toBe(false);
  });

  test('rejects non-Google domain', () => {
    const result = validateGoogleFormUrl('https://example.com/form');
    expect(result.valid).toBe(false);
    expect(result.message).toMatch(/Google Forms/i);
  });

  test('rejects malformed URL', () => {
    const result = validateGoogleFormUrl('not-a-url');
    expect(result.valid).toBe(false);
  });
});
