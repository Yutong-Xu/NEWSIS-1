# New SIS — Interactive Course Registration Prototype

**CUHK-Shenzhen CSC4130 / CSC3160 Assignment 2 — Undergraduate Team 2 — Phase 4**

New SIS is a course planning and registration workspace for undergraduates at
CUHK-Shenzhen. It is a **fully static browser application**: no backend, no
database server, no login — open it and you are in.

## Data boundary (final architecture)

| Storage | Content |
|---|---|
| **Static modules** (`lib/seed/catalog.ts`, `lib/content.ts`) | Fixed reference data: course catalog, sections, degree requirements, term windows, notifications |
| **Browser localStorage** | Everything personal: the visitor persona (random per browser), plans, candidates, registration/waitlist/drop results, language preference |
| **Nothing else** | No server database, no school-system integration of any kind |

- **No login**: on first visit each visitor picks one of three personas (or the
  guided fresh start) — a CSE junior, a CSE freshman, or an SME senior — each with
  a coherent academic history under a fixed demo student number (900000001–3) that
  drives eligibility checks. Switching personas in the profile dialog keeps every
  persona's progress isolated in the same browser.
- **Registration is a browser-local simulation** (`lib/registration.ts`
  `submitRegistration`): priority-ordered validation (time window → already
  enrolled → eligibility → time conflict → credit limit → seats), waitlist
  positions for full courses, results persisted in localStorage across reloads.

## Run it

```sh
pnpm install
pnpm dev    # http://localhost:3000
```

No environment variables, no database setup, no accounts.

## Stack

Next.js 16 + React 19 + TypeScript, Tailwind CSS 4, base-ui/react primitives.
