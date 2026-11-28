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
Create a Google Apps Script attached to the response spreadsheet. The script should:
- Read the response sheet.
- Return a JSON array with a stable response ID if available, question text, and timestamp.
- Optionally include attendee name if collected.
- Require a token or suitable access control.
- Never expose edit capabilities to the LiveConnect app.

Deploy as a web app using an access policy appropriate for the event. Store the deployed endpoint and token in the backend `.env`, not in React.

## 4. Configure LiveConnect
Set:
- `GOOGLE_APPS_SCRIPT_URL`
- `GOOGLE_APPS_SCRIPT_TOKEN` (if the script uses one)

The Google Form responder URL is entered in the LiveConnect admin screen and used for QR generation. It is not the same as the Apps Script response endpoint.

## 5. Verify before the event
- Submit a test question using a phone.
- Confirm it appears in the linked Sheet.
- Trigger sync in LiveConnect.
- Confirm it appears in Pending.
- Approve it and verify it appears in the Q&A view.
- Confirm unapproved questions do not appear in the public display.

## Important
Do not assume that a Google Form responder URL can be used to read responses. Form submission and response retrieval are separate integrations.
