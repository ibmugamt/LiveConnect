# Implementation Plan

Build and validate in this order. Do not attempt the entire product in one large change.

## Milestone 1 — Project foundation
- Create React/Vite/TypeScript frontend and Express/TypeScript backend.
- Add shared types, linting, formatting, health endpoint, environment validation.
- Add a clear local development README.
- Verify frontend and backend start locally.

## Milestone 2 — Session setup and upload
- Admin form for session title, PDF/PPTX upload, and Google Form responder URL.
- Validate URL and upload type/size.
- Convert PPTX to PDF with LibreOffice.
- Persist session metadata in SQLite.
- Generate QR from the exact responder URL.
- Add tests for URL validation and upload validation.

## Milestone 3 — Slide presentation
- Integrate PDF.js.
- Add slide navigation, page count, keyboard navigation.
- Add persistent QR side panel and question count.
- Add final-slide-only **Open Q&A** button.
- Ensure no automatic Q&A transition.

## Milestone 4 — Google response integration
- Add server-side Apps Script JSON integration.
- Normalize and validate response rows.
- Persist and deduplicate questions.
- Add sync status, last successful sync, and error states.
- Do not expose Apps Script secrets or endpoint credentials to frontend.

## Milestone 5 — Moderation and Q&A
- Pending, Approved, Hidden, Answered filters.
- Approve, hide, and mark answered actions.
- Approved-only Q&A display.
- Back to slides action.
- Add empty, loading, and error states.

## Milestone 6 — Hardening
- Tests for sync, deduplication, moderation, and API validation.
- Test offline slide navigation.
- Test large deck behavior and temporary-file cleanup.
- Review accessibility, keyboard navigation, privacy, and security.
- Document setup and troubleshooting.

## Completion checklist
- [ ] PDF upload works.
- [ ] PPTX conversion works when LibreOffice is installed.
- [ ] QR points to the configured Google Form responder URL.
- [ ] QR is visible during presentation.
- [ ] Slide navigation works with mouse and keyboard.
- [ ] Questions sync from Apps Script.
- [ ] Duplicate questions are not created.
- [ ] New questions default to Pending.
- [ ] Only approved questions appear in Q&A view.
- [ ] Final-slide button manually opens Q&A.
- [ ] Back to slides works.
- [ ] Local run and integration setup are documented.
