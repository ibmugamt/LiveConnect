# API Specification — v1

Base path: `/api`

## Sessions
### `POST /sessions`
Create a session and upload a deck using multipart form data.
Fields:
- `title`: string, required.
- `presentation`: PDF or PPTX file, required.
- `googleFormUrl`: HTTPS Google Forms responder URL, required.

Returns:
- `sessionId`
- `title`
- `pageCount`
- `formUrl`
- `qrDataUrl` or a QR image endpoint
- `status`

### `GET /sessions/:sessionId`
Returns session metadata and presentation details.

### `POST /sessions/:sessionId/end`
Ends the active session. Must not delete files unless the user explicitly chooses cleanup.

## Presentation
### `GET /sessions/:sessionId/document`
Streams the converted PDF with appropriate content headers. Support byte ranges if practical.

## Questions
### `GET /sessions/:sessionId/questions`
Query params:
- `status`: `pending | approved | hidden | answered | all`
- `since`: optional ISO timestamp.

Returns question records and sync metadata.

### `POST /sessions/:sessionId/questions/sync`
Triggers a server-side fetch from the configured Apps Script endpoint, normalizes and deduplicates rows, and returns counts:
- `received`
- `inserted`
- `updated`
- `skipped`

### `PATCH /sessions/:sessionId/questions/:questionId`
Body:
- `status`: `pending | approved | hidden | answered`

Only the local speaker/admin interface should be able to call moderation endpoints. For a single-computer local v1, document the trust boundary and bind the server to localhost.

## Health
### `GET /health`
Returns application and integration readiness without exposing secrets.

## Error format
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The Google Form URL must be a valid HTTPS responder URL."
  }
}
```
