# ADR 003: React, TypeScript, Vite and Tailwind, with no backend

Status: accepted by Edward Stewart, 2026-12-22

**Context.** The app is one page over a small fixed list. Checking 811 distances is instant, so it needs no server or index.

**Decision.** React, TypeScript and Vite. Tailwind for styling, because it is part of Treat Health's stack. Colours are CSS variables that swap in dark mode, so components need no `dark:` variants. React and MapLibre (ADR 004) are the only runtime dependencies.

The place search is a plain text field followed by a list of buttons, not an ARIA combobox. It needs no custom keyboard handling, and screen readers already know every part of it.

TypeScript stays on 6.0 and ESLint on 9 until typescript-eslint and eslint-plugin-jsx-a11y support the next major versions.

**Consequences.** Any static host with HTTPS can serve the app.
