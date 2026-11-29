# Google Forms and Sheets Setup

## 1. Create the form
Create a Google Form with a required long-answer question field, for example:
- `Your question`

Optional fields:
- `Name` (only if needed)
- `Organization / Year` (only if needed)

Avoid collecting email addresses unless there is a clear reason. Tell attendees what information is collected and how it will be used.

## 2. Link responses to a Sheet
In Google Forms, open **Responses** and link the form to a Google Sheet. New form submissions will appear as rows.

## 3. Expose a read-only JSON endpoint
In the linked Google Sheet, open **Extensions → Apps Script**, create a read-only `doGet(e)` web app, and store an unguessable shared token in **Project Settings → Script Properties** under `LIVECONNECT_TOKEN`.

Example `Code.gs` (read-only):

```javascript
function doGet(e) {
  var expectedToken = PropertiesService.getScriptProperties().getProperty('LIVECONNECT_TOKEN');
  var providedToken = e && e.parameter ? e.parameter.token : '';

  if (!expectedToken || providedToken !== expectedToken) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: 'Unauthorized' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return ContentService
      .createTextOutput(JSON.stringify([]))
      .setMimeType(ContentService.MimeType.JSON);
  }

  var headers = values[0].map(function (h) { return String(h).trim().toLowerCase(); });
  var tsIdx = headers.indexOf('timestamp');
  var qIdx = headers.indexOf('your question');
  var nameIdx = headers.indexOf('name');

  // Fallback column indices if headers differ (Col A = Timestamp, Col B = Your question)
  if (tsIdx === -1) tsIdx = 0;
  if (qIdx === -1) qIdx = 1;

  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var questionText = String(row[qIdx] || '').trim();
    if (!questionText) continue;

    var rawTs = row[tsIdx];
    var submittedAt = rawTs instanceof Date ? rawTs.toISOString() : String(rawTs || '');
    var attendeeName = nameIdx !== -1 ? String(row[nameIdx] || '').trim() : '';

    rows.push({
      responseId: 'row-' + (r + 1),
      questionText: questionText,
      attendeeName: attendeeName || undefined,
      submittedAt: submittedAt || undefined
    });
  }

  return ContentService
    .createTextOutput(JSON.stringify(rows))
    .setMimeType(ContentService.MimeType.JSON);
}
```

Requirements for the Apps Script endpoint:
- Read only from the response sheet (`SpreadsheetApp.getActiveSpreadsheet()`).
- Return a JSON array with `responseId`, `questionText`, `submittedAt`, and optional `attendeeName`.
- Require an unguessable token (`LIVECONNECT_TOKEN` checked against `e.parameter.token`) — never deploy an unprotected public endpoint if attendee names or internal questions are present.
- Never expose edit or write capabilities to the LiveConnect app.

Deploy as a **Web app** (**Execute as: Me**, **Who has access: Anyone** so the LiveConnect backend can call it with the token). Store the deployed `/exec` URL and token in the backend `.env`, never in React.

## 4. Configure LiveConnect
Set in root `.env`:
- `GOOGLE_APPS_SCRIPT_URL` — your deployed Apps Script Web App `/exec` URL
- `GOOGLE_APPS_SCRIPT_TOKEN` — matches `LIVECONNECT_TOKEN` in Apps Script Script Properties

The Google Form responder URL (for example `https://docs.google.com/forms/d/e/.../viewform`) is entered in the LiveConnect admin screen and encoded into the QR code. It is separate from the Apps Script endpoint.

## 5. Verify before the event
- Submit a test question using a phone.
- Confirm it appears in the linked Sheet.
- Trigger **Sync** in LiveConnect.
- Confirm it appears in **Pending**.
- Approve it and verify it appears in **Public display**.
- Confirm unapproved (`Pending` / `Hidden`) questions do not appear in **Public display**.

## Important
Do not assume that a Google Form responder URL can be used to read responses. Form submission and response retrieval are separate integrations.
