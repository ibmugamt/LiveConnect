# LiveConnect — IBM Bob Project Pack

This folder contains the product and engineering instructions for building LiveConnect.

## Start with IBM Bob
1. Open the project folder in your IDE with IBM Bob.
2. Keep `AGENTS.md` at the repository root.
3. Read `DESIGN.md` and the specifications in `docs/`.
4. Ask Bob to inspect the repository and propose a milestone-based implementation plan before changing files.
5. Implement one milestone at a time and run tests after each milestone.

Suggested first prompt:

> Read `AGENTS.md`, `DESIGN.md`, and all files in `docs/`. Inspect the current repository. Do not start coding yet. Return a concise architecture assessment, identify missing decisions or risks, and propose an implementation plan that follows `docs/IMPLEMENTATION_PLAN.md`. Preserve the product decisions in AGENTS.md.

## Suggested build prompt

> Implement Milestone 1 from `docs/IMPLEMENTATION_PLAN.md`. Follow AGENTS.md and DESIGN.md. Use TypeScript, React, Vite, Node.js, and Express. Do not implement later milestones yet. Include tests and update the README with exact local run commands.

## Important integration note
Google Forms accepts attendee questions and writes them to a linked Google Sheet. The app needs a separate read-only integration to retrieve those responses. This pack proposes a Google Apps Script web app endpoint. Do not assume a Google Form URL alone provides a supported public response-reading API.
