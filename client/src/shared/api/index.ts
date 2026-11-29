import {
  CreateSessionResponse,
  Session,
  QuestionsResponse,
  SyncResult,
  Question,
  QuestionStatus,
  HealthResponse,
} from '../types';

const BASE = '/api';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  createSession: async (formData: FormData): Promise<CreateSessionResponse> => {
    const res = await fetch(`${BASE}/sessions`, { method: 'POST', body: formData });
    return handleResponse<CreateSessionResponse>(res);
  },

  getSession: async (sessionId: string): Promise<Session> => {
    const res = await fetch(`${BASE}/sessions/${sessionId}`);
    return handleResponse<Session>(res);
  },

  listSessions: async (): Promise<Session[]> => {
    const res = await fetch(`${BASE}/sessions`);
    return handleResponse<Session[]>(res);
  },

  updatePageCount: async (sessionId: string, pageCount: number): Promise<void> => {
    const res = await fetch(`${BASE}/sessions/${sessionId}/pagecount`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageCount }),
    });
    await handleResponse(res);
  },

  endSession: async (sessionId: string, cleanup = false): Promise<void> => {
    const res = await fetch(`${BASE}/sessions/${sessionId}/end`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cleanup }),
    });
    await handleResponse(res);
  },

  getQuestions: async (sessionId: string, status = 'all'): Promise<QuestionsResponse> => {
    const res = await fetch(`${BASE}/sessions/${sessionId}/questions?status=${encodeURIComponent(status)}`);
    return handleResponse<QuestionsResponse>(res);
  },

  syncQuestions: async (sessionId: string): Promise<SyncResult> => {
    const res = await fetch(`${BASE}/sessions/${sessionId}/questions/sync`, { method: 'POST' });
    return handleResponse<SyncResult>(res);
  },

  updateQuestion: async (sessionId: string, questionId: string, status: QuestionStatus): Promise<Question> => {
    const res = await fetch(`${BASE}/sessions/${sessionId}/questions/${questionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    return handleResponse<Question>(res);
  },

  getDocumentUrl: (sessionId: string): string => `${BASE}/sessions/${sessionId}/document`,

  checkHealth: async (): Promise<HealthResponse> => {
    const res = await fetch(`${BASE}/health`);
    return handleResponse<HealthResponse>(res);
  },
};
