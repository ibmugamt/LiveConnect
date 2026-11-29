import React, { useEffect, useState, useCallback } from 'react';
import { Button } from '../../shared/components/Button';
import { ErrorMessage } from '../../shared/components/ErrorMessage';
import { QuestionCard } from '../questions/QuestionCard';
import { api } from '../../shared/api';
import { HealthResponse, Question, QuestionCounts, QuestionStatus, SyncState } from '../../shared/types';
import { config } from '../../app/config';

interface Props {
  sessionId: string;
  sessionTitle: string;
  health: HealthResponse | null;
  onBackToSlides: () => void;
}

type Filter = 'pending' | 'approved' | 'hidden' | 'answered' | 'all';
type ViewMode = 'public' | 'moderate';

const FILTERS: { label: string; value: Filter }[] = [
  { label: 'Pending', value: 'pending' },
  { label: 'Approved', value: 'approved' },
  { label: 'Hidden', value: 'hidden' },
  { label: 'Answered', value: 'answered' },
  { label: 'All', value: 'all' },
];

const EMPTY_COUNTS: QuestionCounts = {
  pending: 0,
  approved: 0,
  hidden: 0,
  answered: 0,
  total: 0,
};

function formatTime(iso: string | null): string {
  if (!iso) return 'Never';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function QADashboard({ sessionId, sessionTitle, health, onBackToSlides }: Props) {
  const [viewMode, setViewMode] = useState<ViewMode>('public');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [counts, setCounts] = useState<QuestionCounts>(EMPTY_COUNTS);
  const [syncState, setSyncState] = useState<SyncState | null>(null);
  const [filter, setFilter] = useState<Filter>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);

  const appsScriptConfigured = Boolean(health?.appsScriptConfigured);
  const syncIntervalMs = (health?.syncIntervalSeconds ?? 15) * 1000 || config.syncIntervalMs;
  const activeQueryStatus: Filter = viewMode === 'public' ? 'approved' : filter;

  const fetchQuestions = useCallback(
    async (statusToLoad: Filter, silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await api.getQuestions(sessionId, statusToLoad);
        setQuestions(res.questions);
        setCounts(res.counts);
        setSyncState(res.syncState);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load questions.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [sessionId]
  );

  useEffect(() => {
    fetchQuestions(activeQueryStatus);
  }, [activeQueryStatus, fetchQuestions]);

  const doSync = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await api.syncQuestions(sessionId);
      setSyncState(result.syncState);
    } catch {
      // Server stores safe sync error in sync_state
    } finally {
      await fetchQuestions(activeQueryStatus, true);
      setSyncing(false);
    }
  }, [sessionId, activeQueryStatus, fetchQuestions]);

  // Poll updates while Q&A is open when Apps Script is configured
  useEffect(() => {
    if (!appsScriptConfigured) return;
    const interval = setInterval(() => {
      doSync();
    }, syncIntervalMs);
    return () => clearInterval(interval);
  }, [appsScriptConfigured, syncIntervalMs, doSync]);

  // Escape returns from Q&A to slides when safe
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      onBackToSlides();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onBackToSlides]);

  async function moderate(questionId: string, status: QuestionStatus) {
    setUpdating(questionId);
    try {
      await api.updateQuestion(sessionId, questionId, status);
      await fetchQuestions(activeQueryStatus, true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update question status.');
    } finally {
      setUpdating(null);
    }
  }

  const hasAttendeeNames = questions.some((q) => Boolean(q.attendeeName));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)' }}>
      {/* Header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '12px 24px',
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
          flexShrink: 0,
          flexWrap: 'wrap',
        }}
      >
        <Button variant="secondary" size="sm" onClick={onBackToSlides}>
          ← Back to slides
        </Button>

        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>
            {viewMode === 'public' ? 'Audience Q&A' : 'Question Moderation'}
          </div>
          <div className="text-xs text-secondary">{sessionTitle}</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div
            role="group"
            aria-label="Q&A view mode"
            style={{
              display: 'inline-flex',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('public')}
              className="btn btn-sm"
              style={{
                borderRadius: 0,
                border: 'none',
                background: viewMode === 'public' ? 'var(--primary)' : 'var(--surface)',
                color: viewMode === 'public' ? '#fff' : 'var(--text)',
              }}
            >
              Public display ({counts.approved})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('moderate')}
              className="btn btn-sm"
              style={{
                borderRadius: 0,
                border: 'none',
                borderLeft: '1px solid var(--border)',
                background: viewMode === 'moderate' ? 'var(--primary)' : 'var(--surface)',
                color: viewMode === 'moderate' ? '#fff' : 'var(--text)',
              }}
            >
              Moderate ({counts.pending} pending)
            </button>
          </div>

          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            Last sync: {formatTime(syncState?.lastSuccessAt ?? null)}
          </span>
          <Button variant="secondary" size="sm" onClick={doSync} loading={syncing}>
            ↻ Sync
          </Button>
        </div>
      </header>

      {/* Moderation tabs */}
      {viewMode === 'moderate' && (
        <div style={{ padding: '0 24px', background: 'var(--surface)', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className={`tab ${filter === f.value ? 'active' : ''}`}
                onClick={() => setFilter(f.value)}
              >
                {f.label} ({f.value === 'all' ? counts.total : counts[f.value]})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main content */}
      <div style={{ flex: 1, overflow: 'auto', padding: '24px' }}>
        <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {viewMode === 'moderate' && syncState?.lastError && (
            <ErrorMessage title="Question sync disconnected" message={syncState.lastError} onRetry={doSync} />
          )}

          {viewMode === 'moderate' && !appsScriptConfigured && !syncState?.lastError && (
            <div
              className="text-xs text-secondary"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                padding: '10px 14px',
              }}
            >
              Google Apps Script is not configured yet (<code>GOOGLE_APPS_SCRIPT_URL</code> in <code>.env</code>).
            </div>
          )}

          {hasAttendeeNames && (
            <div
              className="text-xs text-secondary"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                padding: '8px 14px',
              }}
            >
              Privacy note: Attendee names submitted with questions are visible below and in Public display when approved.
            </div>
          )}

          {error && <ErrorMessage message={error} onRetry={() => fetchQuestions(activeQueryStatus)} />}

          {loading ? (
            <div className="empty-state">
              <span className="spinner" style={{ width: 32, height: 32 }} />
            </div>
          ) : questions.length === 0 ? (
            <div className="card empty-state">
              {viewMode === 'public' ? (
                <>
                  <h3>No approved questions to display yet</h3>
                  <p className="text-sm mt-1">
                    {counts.pending > 0
                      ? `${counts.pending} submitted question(s) are waiting in the moderation queue.`
                      : 'Questions submitted via the QR code will appear once synced and approved.'}
                  </p>
                  <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                    <Button variant="primary" size="sm" onClick={() => setViewMode('moderate')}>
                      Open moderation queue{counts.pending > 0 ? ` (${counts.pending} pending)` : ''}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={doSync} loading={syncing}>
                      Sync now
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h3>No questions in {filter === 'all' ? 'this session' : filter}</h3>
                  <p className="text-sm mt-1">
                    Questions submitted via Google Forms enter Pending once synced.
                  </p>
                  <Button variant="secondary" size="sm" onClick={doSync} loading={syncing} className="mt-3">
                    Sync now
                  </Button>
                </>
              )}
            </div>
          ) : (
            questions.map((q) => (
              <QuestionCard
                key={q.id}
                question={q}
                updating={updating === q.id}
                publicMode={viewMode === 'public'}
                onModerate={moderate}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
