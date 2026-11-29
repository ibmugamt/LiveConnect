import React, { useEffect, useState } from 'react';
import { SessionSetup } from '../features/session-setup/SessionSetup';
import { QRPreview } from '../features/session-setup/QRPreview';
import { PresentationView } from '../features/presentation/PresentationView';
import { QADashboard } from '../features/qa-dashboard/QADashboard';
import { CreateSessionResponse, HealthResponse, Session } from '../shared/types';
import { api } from '../shared/api';

type Screen =
  | { name: 'setup' }
  | { name: 'preview'; data: CreateSessionResponse }
  | { name: 'presentation'; data: CreateSessionResponse }
  | { name: 'qa'; data: CreateSessionResponse };

const ACTIVE_SESSION_KEY = 'liveconnect_active_session_id';

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'setup' });
  const [currentPage, setCurrentPage] = useState(1);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    api.checkHealth().then(setHealth).catch(() => {});

    const savedId = sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (savedId) {
      api
        .getSession(savedId)
        .then((session) => {
          if (session && !session.endedAt && session.qrDataUrl) {
            setScreen({
              name: 'presentation',
              data: {
                sessionId: session.id,
                title: session.title,
                pageCount: session.pageCount,
                formUrl: session.googleFormUrl,
                qrDataUrl: session.qrDataUrl,
                status: 'active',
              },
            });
          } else {
            sessionStorage.removeItem(ACTIVE_SESSION_KEY);
          }
        })
        .catch(() => {
          sessionStorage.removeItem(ACTIVE_SESSION_KEY);
        });
    }
  }, []);

  function handleSessionCreated(data: CreateSessionResponse) {
    setCurrentPage(1);
    sessionStorage.setItem(ACTIVE_SESSION_KEY, data.sessionId);
    setScreen({ name: 'preview', data });
  }

  function handleResume(session: Session) {
    if (!session.qrDataUrl) return;
    setCurrentPage(1);
    sessionStorage.setItem(ACTIVE_SESSION_KEY, session.id);
    setScreen({
      name: 'presentation',
      data: {
        sessionId: session.id,
        title: session.title,
        pageCount: session.pageCount,
        formUrl: session.googleFormUrl,
        qrDataUrl: session.qrDataUrl,
        status: 'active',
      },
    });
  }

  function handleStart(data: CreateSessionResponse) {
    setScreen({ name: 'presentation', data });
  }

  function handleOpenQA(data: CreateSessionResponse) {
    setScreen({ name: 'qa', data });
  }

  async function handleEndSession(sessionId: string, cleanup: boolean) {
    try {
      await api.endSession(sessionId, cleanup);
    } catch {
      // Allow returning to setup even if network/server cleanup failed
    }
    sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    setCurrentPage(1);
    setScreen({ name: 'setup' });
  }

  if (screen.name === 'setup') {
    return (
      <SessionSetup
        health={health}
        onCreated={handleSessionCreated}
        onResume={handleResume}
      />
    );
  }

  if (screen.name === 'preview') {
    return (
      <QRPreview
        data={screen.data}
        onStart={() => handleStart(screen.data)}
        onBack={() => {
          sessionStorage.removeItem(ACTIVE_SESSION_KEY);
          setScreen({ name: 'setup' });
        }}
      />
    );
  }

  if (screen.name === 'presentation') {
    return (
      <PresentationView
        sessionId={screen.data.sessionId}
        sessionTitle={screen.data.title}
        qrDataUrl={screen.data.qrDataUrl}
        formUrl={screen.data.formUrl}
        page={currentPage}
        health={health}
        onPageChange={setCurrentPage}
        onOpenQA={() => handleOpenQA(screen.data)}
        onEndSession={(cleanup) => handleEndSession(screen.data.sessionId, cleanup)}
      />
    );
  }

  if (screen.name === 'qa') {
    return (
      <QADashboard
        sessionId={screen.data.sessionId}
        sessionTitle={screen.data.title}
        health={health}
        onBackToSlides={() => setScreen({ name: 'presentation', data: screen.data })}
      />
    );
  }

  return null;
}
