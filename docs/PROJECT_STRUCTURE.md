# Suggested Project Structure

```text
liveconnect/
├── AGENTS.md
├── DESIGN.md
├── README.md
├── .env.example
├── docs/
│   ├── PRODUCT_SPEC.md
│   ├── ARCHITECTURE.md
│   ├── API_SPEC.md
│   ├── DATA_MODEL.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── GOOGLE_FORMS_SETUP.md
│   └── PROJECT_STRUCTURE.md
├── client/
│   ├── src/
│   │   ├── app/
│   │   ├── features/
│   │   │   ├── session-setup/
│   │   │   ├── presentation/
│   │   │   ├── questions/
│   │   │   └── qa-dashboard/
│   │   ├── shared/
│   │   └── main.tsx
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── repositories/
│   │   └── app.ts
│   └── package.json
└── data/                 # runtime data; do not commit
```

This is a suggested structure, not a requirement to generate empty folders before implementation.
