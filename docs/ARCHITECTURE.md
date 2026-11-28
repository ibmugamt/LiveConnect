# Architecture — LiveConnect

## 1. Recommended stack
- Frontend: React + Vite + TypeScript.
- Backend: Node.js + Express + TypeScript.
- Slide conversion: LibreOffice in headless mode.
- Slide rendering: PDF.js.
- QR generation: `qrcode`.
- Local persistence: SQLite for session metadata, question records, and moderation state.
- Live updates: Socket.IO or short-interval polling. Prefer polling for v1 unless push updates are needed.
- Google response bridge: Google Apps Script web app that reads the linked Sheet and returns JSON.
- Validation: Zod (or equivalent) for API and environment validation.

## 2. High-level flow
```text
Admin browser
  | upload deck + session title + Google Form URL
  v
Express API
  |-- validate upload and URL
  |-- convert PPTX to PDF using LibreOffice
  |-- store files locally
  |-- create session in SQLite
  |-- generate QR from responder URL
  |
  | question sync (server-side only)
  v
Google Apps Script endpoint
  |
  v
Linked Google Sheet (Form responses)

React presentation view
  |-- PDF.js slide viewer
  |-- persistent QR panel
  |-- question count + sync state
  |-- final-slide Open Q&A button
  v
Q&A dashboard
  |-- Pending / Approved / Hidden / Answered
  |-- approved-only public display
```

## 3. Frontend modules
- `features/session-setup`: title, file upload, form URL, QR preview.
- `features/presentation`: PDF viewer, slide controls, persistent QR rail.
- `features/questions`: question list, moderation actions, filters.
- `features/qa-dashboard`: approved question display and return-to-slides action.
- `shared/components`: buttons, status labels, dialogs, error and empty states.
- `shared/api`: typed API client.

## 4. Backend modules
- `routes/sessions`: create/read/end session.
- `routes/presentations`: upload and retrieve converted PDF.
- `routes/questions`: list and moderate questions.
- `services/conversion`: PPTX-to-PDF conversion and cleanup.
- `services/qr`: QR generation.
- `services/google-sheets`: fetch response JSON from Apps Script.
- `services/question-sync`: normalize, deduplicate, persist rows.
- `repositories`: SQLite access.
- `config`: environment validation and paths.

## 5. Security and privacy
- Google Apps Script URL and any access token remain on the backend.
- If the Apps Script endpoint is public, use an unguessable access token or deploy with suitable access controls; never put a secret in the frontend bundle.
- Restrict upload extensions and MIME types; do not trust filename alone.
- Set configurable upload size limits.
- Use generated filenames and store uploads outside the public web root.
- Avoid shell command interpolation when invoking LibreOffice; pass arguments safely.
- Validate all URLs and block localhost, loopback, private, link-local, and non-HTTPS addresses.
- Sanitize question text before rendering; render as text, not HTML.
- Collect only attendee data needed by the speaker.
- Keep logs free of form response contents and credentials.

## 6. Important deployment boundary
The slide viewer can work locally after the deck is loaded. Google Forms submission and response synchronization require internet access. Attendees must be able to reach the Google Form URL; the QR must not point to the speaker's localhost app.
