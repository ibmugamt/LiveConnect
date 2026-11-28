# LiveConnect — Agent Instructions

## Mission
Build **LiveConnect**, a locally run presentation companion for talks and events. An administrator loads a presentation and supplies a Google Form URL. The app generates a QR code for that URL, displays it persistently beside the slides, and collects audience questions through the linked Google Form. On the final slide, the speaker manually clicks **Open Q&A** to show the question dashboard.

## Non-negotiable product decisions
- Primary use: one speaker-operated computer running the presentation locally.
- Presentation formats for the first release: PDF and PPTX. Convert PPTX to PDF locally using LibreOffice; render PDF pages in the browser with PDF.js.
- Admin enters the Google Form URL. Generate a QR code from that exact URL.
- QR must contain a URL reachable by attendees on their phones. Never encode `localhost`, `127.0.0.1`, or a private local app URL.
- Google Forms is the audience submission interface. Responses are stored in the linked Google Sheet.
- The app reads responses through a small Google Apps Script web app endpoint or another explicitly configured read-only integration.
- Keep the QR panel visible during normal slide presentation.
- On the final slide, show a speaker-controlled **Open Q&A** action. Do not switch automatically.
- Questions must be moderated before being shown publicly by default. Provide a way to hide a question.
- Do not require attendees to install an app or create an account.
- Keep the first version simple, reliable, and usable offline for slide presentation. Form submission and response synchronization require internet.

## Working agreement
1. Read `DESIGN.md` and every relevant file in `docs/` before implementing.
2. Follow `docs/PRODUCT_SPEC.md` as the source of truth for user flows and acceptance criteria.
3. Follow `docs/ARCHITECTURE.md` for boundaries and technology choices. If a change is needed, explain why before deviating.
4. Implement in small, testable milestones from `docs/IMPLEMENTATION_PLAN.md`.
5. Do not invent Google credentials, spreadsheet IDs, form URLs, or secrets. Use environment variables and document setup.
6. Do not expose secrets in frontend code, logs, screenshots, or committed files.
7. Validate and sanitize all external data. Treat Google Sheet rows as untrusted input.
8. Provide loading, empty, error, and disconnected states for all network-dependent features.
9. Do not claim a question was saved or synchronized unless the backend confirms it.
10. Keep dependencies current and avoid unnecessary packages.

## UX and visual direction
- Professional, minimal, light theme.
- Clean typography, generous spacing, restrained borders and shadows.
- No decorative gradients, excessive animation, emoji, or generic AI imagery.
- Strong contrast and readable slide content.
- Presentation should prioritize the slide; QR and session information live in a compact side panel.
- Q&A screen should be readable from a distance and support moderation.

## Engineering standards
- TypeScript for frontend and backend where practical.
- React + Vite frontend; Node.js + Express backend.
- Use clear feature-based folders and reusable components.
- Keep Google Sheets integration on the server only.
- Use a single configuration module; validate required environment variables at startup.
- Add unit tests for QR URL handling, question normalization/moderation, and API validation.
- Add integration tests for presentation upload and question retrieval where practical.
- Handle large presentations without loading every page bitmap into memory.
- Keep file uploads local, validate file type and size, use safe generated filenames, and clean temporary conversion files.
- Use accessible controls, keyboard navigation, visible focus states, and semantic HTML.

## Expected deliverables
- Working local application.
- Setup instructions and `.env.example`.
- Clear Google Form + Google Sheet + Apps Script setup guide.
- Tests for critical flows.
- No hard-coded event-specific content; presentation title and form URL are configurable.

## Definition of done
A user can upload a PDF/PPTX, enter a Google Form URL, preview its QR, start the presentation, navigate slides, keep the QR panel visible, synchronize questions, moderate them, and click **Open Q&A** on the final slide to show approved questions. Errors and missing configuration are explained clearly.
