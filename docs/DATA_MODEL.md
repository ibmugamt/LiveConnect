# Data Model — v1

## Session
- `id`: UUID/string primary key.
- `title`: string.
- `originalFileName`: string.
- `originalFileType`: `pdf | pptx`.
- `storedFilePath`: local path.
- `pdfFilePath`: converted/renderable PDF path.
- `pageCount`: integer.
- `googleFormUrl`: string.
- `appsScriptEndpoint`: optional server-side configured URL.
- `createdAt`: ISO timestamp.
- `endedAt`: nullable ISO timestamp.

## Question
- `id`: UUID/string primary key.
- `sessionId`: foreign key.
- `sourceResponseId`: nullable string.
- `dedupeKey`: unique string per session.
- `questionText`: string.
- `attendeeName`: nullable string.
- `submittedAt`: nullable ISO timestamp.
- `status`: `pending | approved | hidden | answered`.
- `createdAt`: ISO timestamp.
- `updatedAt`: ISO timestamp.

## SyncState
- `sessionId`: foreign key.
- `lastAttemptAt`: nullable ISO timestamp.
- `lastSuccessAt`: nullable ISO timestamp.
- `lastError`: nullable safe error summary.
- `lastReceivedCount`: integer.
- `lastInsertedCount`: integer.

## Rules
- New imported questions start as `pending`.
- Never overwrite a speaker's moderation status during later sync.
- Deduplicate imported rows using source response ID when possible.
- If no stable ID exists, create a deterministic hash from normalized question text, timestamp, and optional attendee identifier.
- Store timestamps in UTC; display in the local timezone.
