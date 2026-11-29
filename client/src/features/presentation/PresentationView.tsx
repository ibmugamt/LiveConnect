import React, { useEffect, useCallback, useState } from 'react';
import { PdfViewer } from './PdfViewer';
import { SlideControls } from './SlideControls';
import { QRPanel } from './QRPanel';
import { ErrorMessage } from '../../shared/components/ErrorMessage';
import { Button } from '../../shared/components/Button';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { api } from '../../shared/api';
import { HealthResponse, QuestionCounts, SyncState } from '../../shared/types';
import { config } from '../../app/config';

interface Props {
  sessionId: string;
  sessionTitle: string;
  qrDataUrl: string;
  formUrl: string;
  page: number;
  health: HealthResponse | null;
  onPageChange: (page: number) => void;
  onOpenQA: () => void;
  onEndSession: (cleanup: boolean) => void;
}

const EMPTY_COUNTS: QuestionCounts = {
  pending: 0,
  approved: 0,
  hidden: 0,
  answered: 0,
  total: 0,
};

export function PresentationView({
  sessionId,
  sessionTitle,
  qrDataUrl,
  formUrl,
  page,
  health,
  onPageChange,
  onOpenQA,
  onEndSession,
}: Props) {
  const [totalPages, setTotalPages] = useState(0);
  const [pdfError, setPdfError] = useState('');
  const [counts, setCounts] = useState<QuestionCounts>(EMPTY_COUNTS);
  const [syncState, setSyncState] = useState<SyncState | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 840 : false
  );
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const pdfUrl = api.getDocumentUrl(sessionId);
  const appsScriptConfigured = Boolean(health?.appsScriptConfigured);
  const syncIntervalMs = (health?.syncIntervalSeconds ?? 15) * 1000 || config.syncIntervalMs;

  const handlePageCount = useCallback(
    (count: number) => {
      setTotalPages(count);
      if (page > count) onPageChange(count);
      api.updatePageCount(sessionId, count).catch(() => {});
    },
    [sessionId, page, onPageChange]
  );

  const handlePdfError = useCallback((msg: string) => {
    setPdfError(msg);
  }, []);

  const fetchQuestionStatus = useCallback(async () => {
    try {
      const data = await api.getQuestions(sessionId, 'all');
      setCounts(data.counts);
      setSyncState(data.syncState);
    } catch {
      // Slide navigation stays available even if server/network poll fails
    }
  }, [sessionId]);

  const doSync = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await api.syncQuestions(sessionId);
      setSyncState(result.syncState);
    } catch {
      // Error details are stored in server sync_state
    } finally {
      await fetchQuestionStatus();
      setSyncing(false);
    }
  }, [sessionId, fetchQuestionStatus]);

  // Initial load + automatic sync polling only when Apps Script is configured
  useEffect(() => {
    fetchQuestionStatus();
    if (!appsScriptConfigured) return;

    const interval = setInterval(() => {
      doSync();
    }, syncIntervalMs);
    return () => clearInterval(interval);
  }, [fetchQuestionStatus, doSync, appsScriptConfigured, syncIntervalMs]);

  // Keyboard navigation for slides
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (confirmEndOpen) return;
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

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        onPageChange(Math.min(page + 1, totalPages || page));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        onPageChange(Math.max(page - 1, 1));
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [page, totalPages, confirmEndOpen, onPageChange]);

  const isFinalSlide = totalPages > 0 && page === totalPages;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)' }}>
      {/* Top bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 16px',
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
          gap: 12,
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: 14, fontWeight: 600 }}>LiveConnect</span>
        <span
          style={{
            fontSize: 13,
            color: 'var(--text-secondary)',
            flex: 1,
            textAlign: 'center',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {sessionTitle}
        </span>
        <Button variant="secondary" size="sm" onClick={() => setConfirmEndOpen(true)}>
          End session
        </Button>
      </header>

      {/* Main area: slides + persistent QR rail */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
          <div
            style={{
              flex: 1,
              overflow: 'hidden',
              padding: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {pdfError ? (
              <div style={{ maxWidth: 500, width: '100%' }}>
                <ErrorMessage
                  title="Could not load presentation"
                  message={pdfError}
                  onRetry={() => setPdfError('')}
                />
              </div>
            ) : (
              <PdfViewer
                pdfUrl={pdfUrl}
                page={page}
                onPageCount={handlePageCount}
                onError={handlePdfError}
              />
            )}
          </div>

          <SlideControls
            currentPage={page}
            totalPages={totalPages}
            onPrev={() => onPageChange(Math.max(1, page - 1))}
            onNext={() => onPageChange(Math.min(totalPages, page + 1))}
            isFinalSlide={isFinalSlide}
            onOpenQA={onOpenQA}
          />
        </main>

        <QRPanel
          qrDataUrl={qrDataUrl}
          formUrl={formUrl}
          sessionTitle={sessionTitle}
          counts={counts}
          syncState={syncState}
          appsScriptConfigured={appsScriptConfigured}
          syncing={syncing}
          collapsed={railCollapsed}
          onToggleCollapse={() => setRailCollapsed((c) => !c)}
          onSync={doSync}
        />
      </div>

      <ConfirmDialog
        open={confirmEndOpen}
        title="End presentation session?"
        description="This marks the session as ended and returns to session setup. Questions and moderation state remain saved locally."
        confirmLabel="End session"
        checkboxLabel="Also delete uploaded presentation files from disk"
        onConfirm={(cleanup) => {
          setConfirmEndOpen(false);
          onEndSession(cleanup);
        }}
        onCancel={() => setConfirmEndOpen(false)}
      />
    </div>
  );
}
