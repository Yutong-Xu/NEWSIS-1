# New SIS — Interactive Course Registration Prototype

**CUHK-Shenzhen CSC4130 / CSC3160 Final Project — Undergraduate Team 2**

New SIS is a course planning and registration workspace for undergraduates at
CUHK-Shenzhen. It is a **fully static browser application**: no backend, no
database server, no login — open it and you are in.

## Access and setup

```sh
pnpm install
pnpm dev    # http://localhost:3000
```

No environment variables, no database setup, no accounts. For a production
build: `pnpm build && pnpm start`.

The public demo is published at [GitHub Pages](https://yutong-xu.github.io/NEWSIS-1/).
Pushes to `main` build the static site and update that page through
`.github/workflows/deploy-pages.yml`. The hosted demo stores plans and
registration results only in each visitor's browser.

## Target device

**Desktop browser** (13" laptop and up, Chrome/Edge/Safari). The workspace is a
multi-panel planning environment — timetable, candidate list, and plan grid are
meant to be visible side by side — so a desktop viewport is the intended device.
The layout adapts down to tablet widths for basic browsing, but the full
planning experience assumes a desktop-class screen.

## Context of use

Target users are CUHK-Shenzhen undergraduates preparing for course registration:
before the registration window they explore the catalog, assemble and compare
alternative plans; when the window opens they validate, submit, and recover from
full or conflicting courses; afterwards they add/drop and check degree progress.
A visitor should be able to complete the whole journey — explore courses → build
and refine plans → validate → register → recover from failures → swap/drop —
end to end.

Because a real deployment cannot write to university systems, all enrollment
actions are a **browser-local simulation**: catalog data is fixed seed data,
while every personal action is persisted in the browser's localStorage.

## Operating instructions

1. **First visit** — pick one of the three demo personas (CSE junior / CSE
   freshman / SME senior), each with a coherent academic history that drives
   eligibility checks; or take the guided fresh start. From the profile dialog
   in the sidebar footer you can switch between the personas — or a blank-slate
   fresh start — at any time; every identity's progress stays isolated in the
   same browser.
2. **首页概览 (Home)** — registration window countdown, weekly timetable,
   notifications and important updates.
3. **探索课程 (Explore)** — search/filter the catalog, open a course for
   sections and details, add it to candidates or directly into a plan.
4. **我的选课计划 (Plans)** — build up to three plans, reorder priorities with
   drag-and-drop, manage backups, compare plans side by side.
5. **课程注册 (Registration)** — validate a plan (credit limit, eligibility,
   conflicts), submit it, and when a course fails use the recovery panel:
   switch to another plan, register the top-priority alternative, or pick any
   other course. The yellow demo card on this page walks through the failure
   recovery flow with a preset scenario.
6. **加选 / 退选 (Add / Drop)** — review registered and waitlisted courses,
   swap a course for an alternative section or another course, or drop it.
7. **学业进度 (Academic progress)** — degree requirement coverage: enrolled,
   planned, and remaining credits per category.
8. **Settings** — the gear icon in the top bar switches between theme colors
   and changes the interface language between 中文 and English at any time.

The bell icon in the top bar opens notifications about course updates; clicking
one opens the affected course.

## Data boundary

| Storage | Content |
|---|---|
| **Static modules** (`lib/seed/catalog.ts`, `lib/content.ts`) | Fixed reference data: course catalog, sections, degree requirements, term windows, notifications |
| **Browser localStorage** | Everything personal: visitor persona, plans, candidates, registration/waitlist/drop results, language and theme preferences |
| **Nothing else** | No server database, no school-system integration of any kind |

Registration outcomes follow the real system's rules in priority order — time
window → already enrolled → eligibility → time conflict → credit limit → seats —
and a full course joins the waitlist instead of failing outright.

## Stack

Next.js 16 + React 19 + TypeScript, Tailwind CSS 4, base-ui/react primitives.
`pnpm verify` runs typecheck, engine domain tests, and a production build.
