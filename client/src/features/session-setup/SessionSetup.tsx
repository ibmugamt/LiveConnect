import React, { useState, useRef, useEffect } from 'react';
import { Button } from '../../shared/components/Button';
import { Field } from '../../shared/components/Field';
import { ErrorMessage } from '../../shared/components/ErrorMessage';
import { api } from '../../shared/api';
import { CreateSessionResponse, HealthResponse, Session } from '../../shared/types';
import { validateFormUrlClient } from '../../shared/urlValidation';

interface Props {
  health: HealthResponse | null;
  onCreated: (data: CreateSessionResponse) => void;
  onResume: (session: Session) => void;
}

const MAX_BYTES = 100 * 1024 * 1024;

function validateSelectedFile(f: File | null): string | null {
  if (!f) return 'Please upload a PDF or PPTX file.';
  const name = f.name.toLowerCase();
  if (!name.endsWith('.pdf') && !name.endsWith('.pptx')) {
    return 'Only .pdf and .pptx files are supported.';
  }
  if (f.size > MAX_BYTES) {
    return 'File exceeds the 100 MB upload limit.';
  }
  if (f.size === 0) {
    return 'The selected file is empty.';
  }
  return null;
}

export function SessionSetup({ health, onCreated, onResume }: Props) {
  const [title, setTitle] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [activeSessions, setActiveSessions] = useState<Session[]>([]);
  const [resumingId, setResumingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.listSessions()
      .then((list) => setActiveSessions(list.filter((s) => !s.endedAt).slice(0, 3)))
      .catch(() => { /* ignore if backend unreachable initially */ });
  }, []);

  function handleFileChange(selected: File | null) {
    setFile(selected);
    if (selected) {
      const fileErr = validateSelectedFile(selected);
      setErrors((prev) => {
        const next = { ...prev };
        if (fileErr) next.file = fileErr;
        else delete next.file;
        return next;
      });
    }
  }

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Session title is required.';
    const fileErr = validateSelectedFile(file);
    if (fileErr) e.file = fileErr;
    const urlErr = validateFormUrlClient(formUrl);
    if (urlErr) e.formUrl = urlErr;
    return e;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setGlobalError('');
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('googleFormUrl', formUrl.trim());
      fd.append('presentation', file!);
      const data = await api.createSession(fd);
      onCreated(data);
    } catch (err: unknown) {
      setGlobalError(err instanceof Error ? err.message : 'Session creation failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResumeClick(sessionId: string) {
    setResumingId(sessionId);
    try {
      const full = await api.getSession(sessionId);
      onResume(full);
    } catch (err: unknown) {
      setGlobalError(err instanceof Error ? err.message : 'Could not resume session.');
    } finally {
      setResumingId(null);
    }
  }

  const pptxNote = health?.converters?.libreOffice
    ? 'PPTX files are converted locally using LibreOffice.'
    : health?.converters?.powerPoint
      ? 'PPTX files are converted locally using PowerPoint (or LibreOffice if installed).'
      : 'PDF or PPTX, up to 100 MB. PPTX conversion requires LibreOffice or PowerPoint.';

  return (
    <div className="page">
      <div style={{ padding: '32px 0 16px' }}>
        <div className="container">
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>LiveConnect</h1>
          <p className="text-secondary text-sm">Set up your presentation session</p>
        </div>
      </div>

      <div className="container" style={{ paddingBottom: 48, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {activeSessions.length > 0 && (
          <div className="card" style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="text-sm" style={{ fontWeight: 600 }}>Resume active session</div>
            {activeSessions.map((s) => (
              <div
                key={s.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  paddingTop: 6,
                  borderTop: '1px solid var(--border)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="text-sm" style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.title}
                  </div>
                  <div className="text-xs text-secondary">
                    {s.originalFileName} · {new Date(s.createdAt).toLocaleString()}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={resumingId === s.id}
                  onClick={() => handleResumeClick(s.id)}
                >
                  Resume →
                </Button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <Field label="Session title" id="title" error={errors.title} required>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. React Conf 2026 — My Talk"
                autoFocus
              />
            </Field>

            <Field
              label="Presentation file"
              id="file"
              error={errors.file}
              hint={`PDF or PPTX, up to 100 MB. ${pptxNote}`}
              required
            >
              <div
                role="button"
                tabIndex={0}
                aria-label="Select presentation PDF or PPTX file"
                style={{
                  border: `2px dashed ${errors.file ? 'var(--error)' : 'var(--border)'}`,
                  borderRadius: 'var(--radius)',
                  padding: '24px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  background: 'var(--bg)',
                  transition: 'border-color 0.15s',
                }}
                onClick={() => fileRef.current?.click()}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    fileRef.current?.click();
                  }
                }}
                onDragOver={(ev) => ev.preventDefault()}
                onDrop={(ev) => {
                  ev.preventDefault();
                  const dropped = ev.dataTransfer.files[0];
                  if (dropped) handleFileChange(dropped);
                }}
              >
                {file ? (
                  <div>
                    <div style={{ color: 'var(--text)', fontWeight: 500 }}>{file.name}</div>
                    <div className="text-xs text-secondary mt-1">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB — click to replace
                    </div>
                  </div>
                ) : (
                  <span className="text-secondary text-sm">
                    Drag &amp; drop or <span style={{ color: 'var(--primary)' }}>click to browse</span>
                  </span>
                )}
                <input
                  ref={fileRef}
                  id="file"
                  type="file"
                  accept=".pdf,.pptx"
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
              </div>
            </Field>

            <Field
              label="Google Form responder URL"
              id="formUrl"
              error={errors.formUrl}
              hint="Paste the attendee responder link (https://docs.google.com/forms/… or https://forms.gle/…). Avoid collecting personal emails unless needed, and inform attendees how questions are displayed."
              required
            >
              <input
                id="formUrl"
                type="url"
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
                placeholder="https://docs.google.com/forms/d/e/…/viewform"
              />
            </Field>

            {health && !health.appsScriptConfigured && (
              <div
                className="text-xs text-secondary"
                style={{
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  padding: '10px 12px',
                }}
              >
                Question sync is not yet configured (<code>GOOGLE_APPS_SCRIPT_URL</code> is empty in <code>.env</code>).
                Slide presentation and QR display work offline; configure Apps Script when ready to pull audience questions.
              </div>
            )}

            {globalError && <ErrorMessage message={globalError} />}

            <Button type="submit" loading={loading} size="lg">
              {loading ? 'Creating session…' : 'Create session & preview QR'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
