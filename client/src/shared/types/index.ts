export type QuestionStatus = 'pending' | 'approved' | 'hidden' | 'answered';

export interface Session {
  id: string;
  title: string;
  originalFileName: string;
  originalFileType: 'pdf' | 'pptx';
  pageCount: number;
  googleFormUrl: string;
  qrDataUrl?: string;
  createdAt: string;
  endedAt: string | null;
}

export interface Question {
  id: string;
  sessionId: string;
  sourceResponseId: string | null;
  dedupeKey: string;
  questionText: string;
  attendeeName: string | null;
  submittedAt: string | null;
  status: QuestionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionCounts {
  pending: number;
  approved: number;
  hidden: number;
  answered: number;
  total: number;
}

export interface SyncState {
  sessionId: string;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  lastReceivedCount: number;
  lastInsertedCount: number;
}

export interface CreateSessionResponse {
  sessionId: string;
  title: string;
  pageCount: number;
  formUrl: string;
  qrDataUrl: string;
  status: string;
}

export interface QuestionsResponse {
  questions: Question[];
  counts: QuestionCounts;
  syncState: SyncState | null;
}

export interface SyncResult {
  received: number;
  inserted: number;
  updated: number;
  skipped: number;
  syncState: SyncState;
}

export interface HealthResponse {
  status: string;
  db: string;
  appsScriptConfigured: boolean;
  converters?: {
    libreOffice: boolean;
    powerPoint: boolean;
  };
  syncIntervalSeconds?: number;
}
