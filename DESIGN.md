# LiveConnect — Design System

## Product character
A focused, dependable event presentation tool. It should feel like professional conference software, not a social network or an experimental AI dashboard.

## Theme
- Default: light.
- Page background: `#F7F8FA`.
- Main surface: `#FFFFFF`.
- Primary text: `#17191C`.
- Secondary text: `#626A73`.
- Borders: `#E4E7EB`.
- Primary action: `#2457D6`.
- Success: `#16804A`.
- Warning: `#A15C00`.
- Error: `#C0362C`.
- Use color sparingly; status must also be communicated with text/icons.

## Typography
- Use a clean sans-serif system stack or Inter if bundled locally.
- Clear hierarchy: page title, section title, body, metadata.
- Avoid tiny text. Presentation-side information should remain legible at typical laptop/projector viewing distance.

## Layout
### Admin setup
- Centered content area with a sensible max width.
- One clear setup flow: presentation details → upload deck → paste Google Form URL → QR preview → start.
- Show validation close to the relevant field.
- Do not overwhelm the page with advanced settings.

### Presentation mode
- Full-height application shell.
- Main area: slide canvas, largest region.
- Side rail: persistent QR card, short instruction (“Scan to ask a question”), session title, question count and connection status.
- Keep slide controls discreet and accessible.
- Avoid covering slide content with floating widgets.
- On the final slide, reveal a clear **Open Q&A** button. Clicking it changes to the Q&A dashboard; it must not happen automatically.

### Q&A dashboard
- High-contrast, large readable question cards.
- Tabs or filters: Pending, Approved, Hidden.
- Speaker can approve, hide, and mark answered.
- Only approved questions appear in audience-facing/public display mode.
- Include a clear **Back to slides** action.
- Empty state should explain that no questions have arrived yet.

## Components
- Buttons: primary, secondary, danger; consistent heights and focus styles.
- Inputs: visible labels, helpful placeholders, inline errors.
- Cards: subtle border, small radius, minimal shadow.
- Status: text label plus optional icon.
- QR: render with adequate quiet zone and minimum size; provide a copy/open link fallback.
- Slide viewer: preserve aspect ratio; support previous/next and keyboard arrows.

## Interaction
- Keyboard: Left/Right arrows navigate slides when focus is not inside an input; Escape returns from Q&A to slides when safe.
- Confirm destructive actions such as deleting a presentation or clearing a session.
- Show sync time and connection status.
- Poll or push updates without blocking slide navigation.
- Respect reduced-motion preference.

## Responsive behavior
- Admin setup should work on laptop and tablet.
- Presentation mode is optimized for a laptop connected to a projector.
- If the window is too narrow, allow the QR rail to collapse, but never let it cover the slide.
- Q&A dashboard must remain usable on a laptop and tablet.

## Avoid
- Dark-only theme.
- Large decorative hero sections.
- Excessive cards, gradients, animations, emojis, or ornamental illustrations.
- Fake live data or fabricated questions.
- Showing unmoderated questions by default.
