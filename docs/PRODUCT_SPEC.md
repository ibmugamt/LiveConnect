# Product Requirements — LiveConnect

## 1. Overview
LiveConnect is a local presentation application with a persistent audience QR panel and a speaker-controlled Q&A reveal at the end of a talk.

## 2. Users
- **Administrator / Speaker:** prepares the session, loads the presentation, configures the form URL, runs slides, moderates questions, and opens Q&A.
- **Attendee:** scans the QR code on a phone and submits a question through Google Forms.

## 3. Core workflow
1. Speaker opens the local admin page.
2. Speaker enters a session title.
3. Speaker uploads a PDF or PPTX.
4. Speaker pastes the Google Form responder URL.
5. App validates the URL and generates a QR code from it.
6. Speaker previews the deck and QR, then starts presentation mode.
7. Slides appear in the main region; QR and scan instruction remain visible in a side rail.
8. Attendees scan the QR and submit questions in Google Forms.
9. Google Forms stores submissions in its linked Google Sheet.
10. LiveConnect retrieves new rows using the configured Apps Script endpoint.
11. New questions enter the Pending queue.
12. Speaker approves or hides questions.
13. On the final slide, speaker clicks **Open Q&A**.
14. Q&A dashboard displays approved questions. Speaker can mark questions answered and return to slides.

## 4. Functional requirements
### Session setup
- Create a session with title, uploaded deck, and Google Form responder URL.
- Support PDF and PPTX.
- Generate QR automatically from the exact form URL.
- Show QR preview and a clickable/copyable form link.
- Validate URL scheme (`https`) and reject local/private URLs.
- Show clear conversion and validation errors.

### Presentation
- Render one slide/page at a time.
- Navigate previous/next using on-screen controls and keyboard arrows.
- Display current page and total pages.
- Keep QR panel visible throughout normal presentation.
- Display question count and sync status.
- On final slide, show a manually activated **Open Q&A** button.
- Do not auto-open Q&A.

### Question ingestion and moderation
- Retrieve questions from a configured server-side endpoint.
- Normalize incoming rows into a stable internal question model.
- Deduplicate using a stable source response ID where available; otherwise use a deterministic hash of normalized fields and timestamp.
- New questions default to Pending.
- Speaker can approve, hide, and mark answered.
- Only approved questions appear in the Q&A presentation view.
- Preserve original submission timestamp and optional attendee name/email only if the form collects them.
- Provide an explicit privacy note if identifying information is collected.

### Q&A dashboard
- Show approved questions prominently.
- Provide filters for Pending, Approved, Hidden, and Answered.
- Support refresh/sync status and last successful sync time.
- Provide Back to slides.
- Empty and error states must be clear.

### Local data and sessions
- Save session metadata and moderation states locally.
- Do not store Google credentials in browser storage.
- Provide a way to end/clear a session with confirmation.
- First release may support one active session at a time.

## 5. Non-functional requirements
- Slides must remain navigable if the network or Google integration is unavailable.
- No attendee account or app installation required.
- Keep question polling lightweight and configurable.
- Handle large decks without retaining all rendered pages in memory.
- Upload validation and safe temporary file handling.
- Accessible contrast, keyboard use, focus states, and semantic labels.
- Never log secrets or full attendee personal details unnecessarily.

## 6. Out of scope for v1
- Native mobile app.
- Attendee login or accounts.
- Built-in custom question form.
- Multiple simultaneous rooms.
- AI-generated answers or automatic question summarization.
- Public internet hosting of the slide deck.
- Automatic Q&A transition.

## 7. Acceptance criteria
- A valid Google Form responder URL produces a scannable QR containing that exact URL.
- Invalid or local URLs are rejected with a useful explanation.
- PDF uploads render and navigate.
- PPTX uploads convert locally to PDF and render.
- QR rail remains visible in presentation mode.
- Question ingestion creates Pending questions and does not duplicate existing rows.
- Unapproved questions are not shown in the public Q&A view.
- Final slide shows **Open Q&A**; clicking it opens the dashboard.
- Speaker can return to slides.
- Presentation navigation continues when Google sync is unavailable.
