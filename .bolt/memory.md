# Project memory

## Product intent & audience

- **AcadBridge**: an academic learning/bridge product.
- Subject coverage includes **Operating Systems (OS)** and **Database Management Systems (DBMS)** concepts.
- A project brief exists (`AcadBridge_Project_Brief.pdf`) as an authoritative explanation doc; UI likely needs to present or support these academic topics.

## Brand personality & voice

- Academic but approachable; bridge between learners and complex CS topics.
- Clear, explanatory tone suitable for students.

## Visual design & UX direction

- Stack: Vite + React (JSX), Tailwind CSS, React hooks, Lucide React icons.
- Path alias `@/` → `src/`.
- Prefer unique, production-quality designs (per `.bolt/prompt`); avoid generic/cookie-cutter templates.
- No extra UI/icon packages beyond Lucide React unless explicitly requested.

## Decisions, constraints & rationale

- Framework locked to vite-react.
- Only Lucide React for icons; Tailwind for styling; no external UI theme libraries.
- Module imports via `@/` alias, not deep relative paths.
- PDF brief is a source of truth for project scope/content.

## Open questions & assumptions

- Exact feature set for AcadBridge UI not yet specified (view lessons? quizzes? downloads?).
- Whether the app should embed/render the PDF content or link to it.
- Target audience specifics (university students? self-learners?) unconfirmed.
- Visual theme/color palette not yet chosen.