# LiveConnect

A locally-run presentation companion for talks and events. Upload a PDF or PPTX deck, display a persistent Google Form QR code beside your slides, moderate incoming audience questions, and manually open the Q&A dashboard on the final slide.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript |
| Backend | Node.js + Express + TypeScript |
| Database | SQLite (`better-sqlite3`) |
| Slide rendering | PDF.js (`pdfjs-dist`) |
| QR generation | `qrcode` |
| PPTX conversion | LibreOffice (`soffice` headless) with Windows PowerPoint COM fallback |

---

## Quick start

### 1. Prerequisites

- **Node.js 18+** (tested with Node 20)
- **npm 9+**
- **For PPTX uploads:**
  - **LibreOffice** (recommended, cross-platform): install from https://www.libreoffice.org/download/ and ensure `soffice` is on your `PATH` (or set `LIBREOFFICE_PATH` in `.env`).
  - **Windows fallback:** if LibreOffice is not installed, LiveConnect automatically falls back to Microsoft PowerPoint COM automation when Microsoft PowerPoint is installed on the host.
  - **PDF uploads** work immediately with zero external converters.

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` in the repository root:

```dotenv
PORT=4000
HOST=127.0.0.1
NODE_ENV=development
DATABASE_PATH=./data/liveconnect.sqlite
UPLOAD_DIR=./data/uploads
MAX_UPLOAD_MB=100

# Optional: set these to enable question sync from Google Sheets
GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec
GOOGLE_APPS_SCRIPT_TOKEN=your-secret-token

# Question sync interval in seconds
QUESTION_SYNC_INTERVAL_SECONDS=15

# Optional: explicit path to soffice binary if not on PATH
LIBREOFFICE_PATH=
```

### 3. Install dependencies

```bash
npm install
npm run install:all
```

### 4. Run in development

Run both server and client from the repository root:

```bash
npm run dev
```

Or run them in separate terminals:

```bash
# Terminal 1 — Server (http://127.0.0.1:4000)
cd server && npm run dev

# Terminal 2 — Client (http://localhost:5173)
cd client && npm run dev
```

Then open **http://localhost:5173** in your browser.

---

## Google Forms setup

See [docs/GOOGLE_FORMS_SETUP.md](docs/GOOGLE_FORMS_SETUP.md) for the full setup guide and ready-to-paste `Code.gs` Apps Script.

1. Create a Google Form with a required `"Your question"` field.
2. Link responses to a Google Sheet.
3. Deploy the read-only Apps Script Web App (`doGet`) protected by a token in Script Properties.
4. Set `GOOGLE_APPS_SCRIPT_URL` and `GOOGLE_APPS_SCRIPT_TOKEN` in `.env`.

The **Google Form responder URL** (`https://docs.google.com/forms/d/e/.../viewform`) goes in the LiveConnect setup form and becomes the audience QR code. The **Apps Script URL** stays strictly on the backend in `.env`.

---

## Usage flow

1. Open `http://localhost:5173`.
2. Enter a session title, upload a `.pdf` or `.pptx` deck, and paste the Google Form responder URL.
3. Preview the QR code (and copy/test the link), then click **Start presentation**.
4. Navigate slides using the on-screen buttons or keyboard arrows (`←` / `→`, `PageUp` / `PageDown`).
5. The QR panel remains visible beside the slides (and can be collapsed on narrow screens without covering slides).
6. On the **final slide**, click **Open Q&A** (Q&A never opens automatically).
7. **Public display** shows only **Approved** questions; switch to **Moderate** to filter `Pending`, `Approved`, `Hidden`, `Answered`, or `All` and moderate questions.
8. Click **Back to slides** (or press `Escape`) to return to your exact slide anytime.

---

## Project structure

```text
liveconnect/
├── server/              Node.js + Express API
│   └── src/
│       ├── config/       Environment validation & root path resolution
│       ├── routes/       sessions, presentations, questions
│       ├── services/     QR, PPTX conversion, Apps Script sync, URL validation
│       ├── repositories/ SQLite schema & queries
│       ├── __tests__/    Unit & API integration tests
│       └── app.ts        Express app & server entrypoint
├── client/              React + Vite frontend
│   └── src/
│       ├── app/          App shell, global CSS, config
│       ├── features/     session-setup, presentation, questions, qa-dashboard
│       └── shared/       UI components, API client, types, validation
├── data/                Runtime SQLite DB & uploaded decks (gitignored)
└── docs/                Architecture, API spec, data model, Google Forms guide
```

---

## Testing & building

```bash
# Run server unit & integration tests
cd server && npm test

# Build server & client
npm run build
```

---

## Troubleshooting

| Issue | Fix |
|---|---|
| PPTX conversion fails | Install LibreOffice (`soffice` on `PATH` or set `LIBREOFFICE_PATH`), ensure desktop PowerPoint can automate on Windows, or export as PDF from PowerPoint and upload the PDF |
| QR rail squeezed on narrow window | Click `»` on the QR rail to collapse it to a slim strip without covering slides |
| Questions not syncing | Check `GOOGLE_APPS_SCRIPT_URL` & `GOOGLE_APPS_SCRIPT_TOKEN` in `.env` and test `GET /api/health` |
| PDF fails to render | Confirm the Express server is running on port `4000` (`http://127.0.0.1:4000/health`) |

---

## Trust boundary & security notes

- Single-computer local v1: server binds to `127.0.0.1` by default; moderation endpoints are intended for the local speaker browser only.
- Google Apps Script URL and token remain strictly on the backend and are redacted from error summaries.
- Uploaded files are validated by extension, MIME type, size limit, and file magic bytes (`%PDF-` / ZIP `PK`), saved under UUID filenames, and served via controlled streaming endpoints.
- Question text is rendered as plain text in React (never HTML).
- The QR code encodes the attendee-reachable Google Form URL — never `localhost` or private IPs.
