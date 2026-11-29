import QRCode from 'qrcode';

export async function generateQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: 'M',
    margin: 4,
    width: 400,
    color: {
      dark: '#17191C',
      light: '#FFFFFF',
    },
  });
}

