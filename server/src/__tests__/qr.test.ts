import { generateQrDataUrl } from '../services/qr';

describe('generateQrDataUrl', () => {
  test('generates a PNG data URL for a responder link', async () => {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSexample/viewform';
    const dataUrl = await generateQrDataUrl(url);
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(dataUrl.length).toBeGreaterThan(200);
  });
});

