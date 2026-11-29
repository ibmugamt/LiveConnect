import React, { useState } from 'react';
import { QuestionCounts, SyncState } from '../../shared/types';

interface Props {
  qrDataUrl: string;
  formUrl: string;
  sessionTitle: string;
  counts: QuestionCounts;
  syncState: SyncState | null;
  appsScriptConfigured: boolean;
  syncing: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSync: () => void;
}

function formatTime(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function QRPanel({
  qrDataUrl,
  formUrl,
  sessionTitle,
  counts,
  syncState,
  appsScriptConfigured,
  syncing,
  collapsed,
  onToggleCollapse,
  onSync,
}: Props) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  }

  if (collapsed) {
    return (
      <aside className="presentation-rail-collapsed" aria-label="Collapsed QR panel">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ padding: '6px 8px', fontSize: 12 }}
          onClick={onToggleCollapse}
          title="Show QR panel"
          aria-label="Show QR panel"
        >
          «
        </button>
        <div
          title={`${counts.total} questions (${counts.pending} pending)`}
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: 'var(--primary)',
            background: '#EEF2FF',
            borderRadius: 99,
            padding: '2px 7px',
          }}
        >
          {counts.total}
        </div>
        <span
          style={{
            writingMode: 'vertical-rl',
            fontSize: 11,
            color: 'var(--text-secondary)',
            letterSpacing: '0.04em',
          }}
        >
          QR &amp; Q&amp;A
        </span>
      </aside>
    );
  }

  const hasError = Boolean(syncState?.lastError);
  let statusText = 'Offline / Not configured';
  let statusColor = 'var(--text-secondary)';
  if (syncing) {
    statusText = 'Syncing…';
    statusColor = 'var(--primary)';
  } else if (hasError) {
    statusText = 'Disconnected';
    statusColor = 'var(--error)';
  } else if (appsScriptConfigured && syncState?.lastSuccessAt) {
    statusText = 'Connected';
    statusColor = 'var(--success)';
  } else if (appsScriptConfigured) {
    statusText = 'Ready to sync';
    statusColor = 'var(--text-secondary)';
  }

  return (
    <aside className="presentation-rail" aria-label="Audience QR and question status">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: 2,
            }}
          >
            Session
          </div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', wordBreak: 'break-word' }}>
            {sessionTitle}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ padding: '4px 8px', fontSize: 12 }}
          onClick={onToggleCollapse}
          title="Collapse QR panel"
          aria-label="Collapse QR panel"
        >
          »
        </button>
      </div>

      <hr className="divider" style={{ margin: 0 }} />

      {/* QR code */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <img
          src={qrDataUrl}
          alt="QR code — scan to ask a question"
          style={{
            width: '100%',
            maxWidth: 196,
            background: '#fff',
            border: '1px solid var(--border)',
            borderRadius: 6,
            padding: 8,
          }}
        />
        <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', textAlign: 'center' }}>
          Scan to ask a question
        </p>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={handleCopy}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--primary)',
              fontSize: 11,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {copied ? 'Copied!' : 'Copy link'}
          </button>
          <span className="text-xs text-secondary">·</span>
          <a
            href={formUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: 11, color: 'var(--primary)' }}
          >
            Open form ↗
          </a>
        </div>
      </div>

      <hr className="divider" style={{ margin: 0 }} />

      {/* Question count */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Questions</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{counts.total}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: 'var(--text-secondary)' }}>
          <span>Pending: {counts.pending}</span>
          <span>Approved: {counts.approved}</span>
        </div>
      </div>

      {/* Sync status */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Status</span>
          <span style={{ fontSize: 11, fontWeight: 600, color: statusColor }}>{statusText}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Last sync</span>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {formatTime(syncState?.lastSuccessAt ?? null)}
          </span>
        </div>
        {hasError && (
          <p style={{ fontSize: 11, color: 'var(--error)', lineHeight: 1.4, wordBreak: 'break-word' }}>
            {syncState?.lastError}
          </p>
        )}
        <button
          type="button"
          onClick={onSync}
          disabled={syncing}
          className="btn btn-secondary btn-sm"
          style={{ marginTop: 4, width: '100%', fontSize: 12 }}
        >
          {syncing && <span className="spinner" style={{ width: 12, height: 12 }} />}
          {syncing ? 'Syncing…' : '↻ Sync now'}
        </button>
      </div>
    </aside>
  );
}
