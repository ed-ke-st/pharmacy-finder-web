# Working on this repository

A static React, TypeScript, Vite and Tailwind app. Read `README.md` and `docs/decisions/` first.

- Never send, log or store the user's location. Do not add analytics, remote fonts or third-party requests. The OpenFreeMap map is the one exception (ADR 004).
- Accessibility comes first. Read `docs/accessibility.md` before changing focus, announcements, motion or the map.
- Keep the map credit visible, and never covered by a panel.
- The app must still work when the map does not load.
- Ask for location only when the user presses the button.
- Do not show opening hours, stock or travel time without a reliable source.
- Do not edit `public/data/` by hand. Change `scripts/build-data.mjs` and rebuild.
- Show missing data as missing. Never invent a name or an address.
- Keep `fixtures/behavior.v1.json` the same as the iOS copy. Raise its version when it changes.
- Put visible text in `src/strings.ts`, and colours in the tokens in `src/index.css`.
- Justify each new dependency. Do not weaken a test to make it pass.
- Before you call work done, run typecheck, lint, test, build and test:e2e, and report what actually ran.
