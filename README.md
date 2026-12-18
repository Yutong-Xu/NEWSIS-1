# New SIS

**CUHK-Shenzhen · CSC4130 / CSC3160 Final Project · Undergraduate Team 2**

[Open the live demo](https://yutong-xu.github.io/NEWSIS-1/) · [Try registration recovery](#try-registration-recovery) · [Run locally](#run-locally)

New SIS is a bilingual course registration prototype for undergraduates at The Chinese University of Hong Kong, Shenzhen. Students can compare weekly schedules, keep alternative lecture and tutorial combinations, and try a different section when their first choice fills up.

**All registration is simulated.** The demo uses a sample Fall 2026 catalog. It cannot reserve university seats or change academic records. A desktop browser gives the timetable and candidate list the most room.

## Try registration recovery

This is the quickest way to see how New SIS handles a full lecture. The exercise is separate from your saved plans.

1. Open the [demo](https://yutong-xu.github.io/NEWSIS-1/) and select **Enter workspace** to use the third-year CSE profile. The welcome screen and workspace default to English. Use **中文 / English** in the top bar to save a language preference in this browser.
2. Go to **Registration** and select **Start demo** in the registration recovery panel.
3. Select **Register Plan A**. Four courses succeed, while **CSC4130 L01** fills up.
4. Choose **Register CSC4130 L02**. Check that the timetable moves CSC4130 to Tuesday and Thursday, 12:00–13:20, and that the four other registrations remain in place.
5. Select **Replay demo** to try Plan B, the highest-priority available backup, or a course you choose yourself. **Exit demo** returns to your own workspace.

CSC4130 L02 is a sample section created for this exercise. To explore multiple lectures in the regular catalog, search for **DDA2081**.

## Build and compare schedules

| Workspace | What to try |
| --- | --- |
| **Overview** | Review course updates and the active plan’s weekly timetable. Select a class to inspect its details. |
| **Explore courses** | Search by code, title or instructor. Search within department and instructor filters, select multiple class days, and check seats and eligibility. |
| **Candidate courses** | Save alternatives without committing to a schedule. Each lecture (LEC) has its own card. Use **Choose TUT** to save one or more tutorials for that lecture. |
| **My course plans** | Create, copy, rename and compare up to five plans. Hide the candidate sidebar for a wider timetable. Expand **Courses** to manage the plan, or scroll below the timetable to reorder **Course priority**. |
| **Registration** | Run the pre-registration check, then submit a plan during the simulated registration window. Review any failures or waitlist results before choosing a recovery option. |
| **Add / Drop** | Inspect registered courses, change a lecture section or drop a course. |
| **Degree Progress** | Review completed, enrolled and planned credits against the sample degree requirements. |

### One lecture, two possible tutorials

On the **DDA2081 L02** candidate card, select **Choose TUT**, save **T01** and **T02**, then use **Add to Plan** to put T01 in Plan A and T02 in Plan B. Both tutorials remain on the candidate card. Each plan uses only its own selection, so you can compare the two evenings without rebuilding the rest of the week.

Adding a course to a plan also saves it to Candidates. Removing it from one plan keeps it available for other plans. Updating a plan does not change an existing registration.

## What the prototype stores

- **Student profiles.** Try a first-year CSE student, third-year CSE student or fourth-year SME student to see how academic history changes eligibility. A fresh start is also available. Switch profiles from the sidebar footer.
- **Local progress.** Plans, candidates and simulated results are stored per profile in the browser’s local storage. They do not sync across devices or between the live site and localhost. Clearing site data removes them.
- **Preferences.** Use the gear icon to choose a theme and control the sidebar help card and weekly preview.
- **Sample data.** The [catalog](lib/seed/catalog.ts) defines meeting times, seat counts, term dates and the 18-credit limit. The regular registration window follows the device clock. The scripted recovery demo works independently of that window.
- **Upload previews.** **Upload course list** under Explore courses and **Upload academic records** under Degree Progress describe future PDF and academic record imports. Both buttons only open explanations. They do not read files, transmit documents or modify data.

## Run locally

Use Node.js 24 and pnpm. The repository specifies pnpm 12.3.4 in [package.json](package.json). No university account, database or API credentials are required.

```sh
git clone https://github.com/Yutong-Xu/NEWSIS-1.git
cd NEWSIS-1
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000/) or the URL printed by Next.js. If PowerShell cannot find pnpm, install it with `npm install --global pnpm@12.3.4` and reopen the terminal.

### Checks and builds

| Command | Purpose |
| --- | --- |
| `pnpm typecheck` | Check TypeScript across the application. |
| `pnpm test` | Test eligibility, seat accounting, registration, alternative lectures, swaps, drops and candidate combinations. |
| `pnpm verify` | Run the type check, tests and a production build. |
| `pnpm build` followed by `pnpm start` | Run the production build locally. |

To generate a standalone static site in PowerShell, run the following in the project directory.

```powershell
$env:STATIC_EXPORT = "1"
pnpm exec next build
Remove-Item Env:STATIC_EXPORT
pnpm run export:serve
```

## Implementation and deployment

New SIS uses Next.js 16, React 19, TypeScript, Tailwind CSS 4 and Base UI. The browser runs the registration rules against a static catalog.

| Source | Responsibility |
| --- | --- |
| [Workspace](components/new-sis.tsx) and [timetable](components/timetable.tsx) | Navigation, plan state, calendar rendering and course actions |
| [Catalog adapter](lib/api.ts) and [candidate variants](lib/candidate-variants.ts) | Project a selected lecture and tutorial into meetings and keep alternatives separate |
| [Registration engine](lib/registration.ts) | Check enrollment, conflicts, eligibility, credits, seats and waitlist outcomes |
| [Recovery flow](components/recovery-flow.tsx) and [scripted demo](components/plan-registration-demo.tsx) | Handle a student’s simulated results and provide a repeatable classroom exercise |
| [Storage](lib/storage.ts) and [profiles](lib/persona.ts) | Persist browser-local progress and supply student backgrounds |

Pushes to `main` trigger the [GitHub Pages workflow](.github/workflows/deploy-pages.yml). It installs locked dependencies, runs checks, builds the static export and deploys `out/`. The Pages build uses the `/NEWSIS-1` base path in [next.config.mjs](next.config.mjs). If you fork the repository under a different name, update that path and the demo links.

[View deployment runs](https://github.com/Yutong-Xu/NEWSIS-1/actions/workflows/deploy-pages.yml)
