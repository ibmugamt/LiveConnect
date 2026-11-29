import React, { useState } from 'react';
import { CreateSessionResponse } from '../../shared/types';
import { Button } from '../../shared/components/Button';

interface Props {
  data: CreateSessionResponse;
  onStart: () => void;
  onBack: () => void;
}

export function QRPreview({ data, onStart, onBack }: Props) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(data.formUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  }

  return (
    <div className="page">
      <div style={{ padding: '32px 0 16px' }}>
        <div className="container">
          <button onClick={onBack} className="btn btn-secondary btn-sm" style={{ marginBottom: 16 }}>
            ← Back
          </button>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Session ready</h1>
          <p className="text-secondary text-sm">{data.title}</p>
        </div>
      </div>

      <div className="container" style={{ paddingBottom: 48, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <p className="text-sm text-secondary">QR code for audience — scan to ask a question</p>
          <img
            src={data.qrDataUrl}
            alt="QR code linking to Google Form"
            style={{
              width: 240,
              height: 240,
              background: '#fff',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 12,
            }}
          />
          <p className="text-xs text-secondary" style={{ wordBreak: 'break-all', textAlign: 'center', maxWidth: 460 }}>
            {data.formUrl}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Button variant="secondary" size="sm" onClick={handleCopy}>
              {copied ? 'Copied link' : 'Copy form link'}
            </Button>
            <a
              href={data.formUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              Open form ↗
            </a>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div className="text-sm" style={{ fontWeight: 500 }}>Presentation ready</div>
            <div className="text-xs text-secondary mt-1">Slide viewer runs locally with persistent QR rail</div>
          </div>
          <Button onClick={onStart} size="lg">
            Start presentation →
          </Button>
        </div>

        <div className="card" style={{ background: '#FFFBF0', borderColor: '#F0D58C' }}>
          <p className="text-sm" style={{ fontWeight: 500, marginBottom: 4 }}>Before you present</p>
          <ul className="text-sm text-secondary" style={{ paddingLeft: 20, lineHeight: 1.8 }}>
            <li>Confirm the Google Form link opens and accepts responses on a phone.</li>
            <li>Verify <code>GOOGLE_APPS_SCRIPT_URL</code> is configured in <code>.env</code> if syncing questions live.</li>
            <li>Submit a test question and verify it arrives as Pending.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
