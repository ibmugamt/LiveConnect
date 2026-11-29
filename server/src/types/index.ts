export interface Session {
  id: string;
  title: string;
  originalFileName: string;
  originalFileType: 'pdf' | 'pptx';
  storedFilePath: string;
  pdfFilePath: string;
  pageCount: number;
  googleFormUrl: string;
  createdAt: string;
  endedAt: string | null;
}

export type QuestionStatus = 'pending' | 'approved' | 'hidden' | 'answered';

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

export interface SyncState {
  sessionId: string;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  lastReceivedCount: number;
  lastInsertedCount: number;
}

export interface AppsScriptRow {
  responseId?: string;
  questionText: string;
  attendeeName?: string;
  submittedAt?: string;
}
