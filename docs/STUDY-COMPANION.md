# Sopaan108 study companion review

The feature branch starts at `42ba3476`. It keeps Next.js 16.3.4, React, TypeScript, Supabase Auth, Postgres and the existing Vercel setup. It adds no application dependencies. The two SQL migrations are for review. No live database or production release was changed during this work.

## Dashboard comparison

Both builds used the same synthetic study plan with one task and two subjects. These are viewport captures from Chromium. At 375 pixels the original page was 381 pixels wide. The updated page fits, and students can start the next task before scrolling.

| View | Original | Updated | Updated dark |
| --- | --- | --- | --- |
| Desktop | [1440px](review/before-1440.webp) | [1440px](review/after-1440.webp) | [1440px](review/dark-1440.webp) |
| Mobile | [375px](review/before-375.webp) | [375px](review/after-375.webp) | [375px](review/dark-375.webp) |

![Updated desktop dashboard](review/after-1440.webp)

## Findings and fixes

| Symptom | Cause and resolution |
| --- | --- |
| Conflicting countdowns | The timetable generator's planning window was described like an exam countdown. The generator labels its planning period separately and the dashboard shows one target date. |
| Mismatched syllabus totals | Screens counted personal and official topics differently. Official totals use syllabus IDs. Adding a personal topic with the same name leaves the official denominator intact. |
| Seconds earned streaks | Any recorded activity could qualify. Personal streaks now accumulate timer and stopwatch time by local calendar date with a configurable 15-minute default. The existing freeze rules remain available. Manual entries and imported logs still contribute to personal progress. |
| Lost leaderboard hours | Over-limit days were discarded. The board now caps each eligible day at 16 hours before summing a period. Only the owner sees their excess competitive timer time. Shared comparisons use IST and a fixed 15-minute consistency threshold for everyone. Recorded timer time cannot establish attention. |
| Fractional minutes and inconsistent labels | Common duration, percentage and quantity formatters keep calculation precision separate from display. |
| Duplicate buddy cards and an incomplete checklist | The search and existing-relationship lists could both render the same person. A stable public profile identifier allows deduplication without exposing account IDs. The checklist checks accepted friendships in either direction. |
| Stale plans and double counts | Derived timer rows use the session identity and local day. Idle dashboard and report views request only newer plan versions on focus, reconnect and at one-minute intervals. The owner and version checks continue to protect writes. |
| Layout and hydration | Header actions and hidden chart labels exceeded narrow viewports. These now wrap within bounds. Stable date rendering fixes a server and browser punctuation mismatch. Sidebar controls have distinct accessible names. |

## What to try

1. Select an exam, then switch goals in a second tab. Return to the dashboard and check the goal and countdown. Change the personal time zone or streak threshold in Settings.
2. Start a task, pause it, resume and save. Check time, the linked habit, the weekly report and the study calendar. The task stays open until explicitly completed. Continue studying starts a fresh timer using the last saved configuration where available.
3. Open Study backlog. Pick a strategy, capacity and rest days. Preview deferred work, cancel or confirm. Restore the previous plan to undo unchanged assignments. Completed work and later edits stay intact.
4. Review the collapsible syllabus, search for a personal topic and check the official total. Try Focus Mode and reload. Sidebar, subject visibility and Focus Mode preferences are local to the browser and account.
5. Inspect Exam readiness, print a weekly report or save it as PDF. Missing performance categories are excluded and the available weights are normalized. The indicator measures preparation and cannot predict an exam result.
6. Use the study calendar's arrow keys, open Mistake notebook, retry a question and mark it understood. Review intervals are 1, 3, 7 and 21 days. Existing mock and PYQ entries supply aggregate mistakes. Students add any missing question, answer and explanation themselves.
7. In staging, use two consenting test accounts in the same cohort. Search for a partial handle with @, accept a request and select individual statistics under Study Buddies. Check visibility from the other account, send encouragement, then stop sharing. Global visibility switches still apply. Confirm that an unrelated account cannot read private circles.
8. Turn on selected reminders, set quiet hours and try a scheduled task. Reminders run while the application is open. Browser notifications require explicit permission. Email and closed-browser delivery are outside this implementation.

## Verification

| Check | Result |
| --- | --- |
| Node test suite | 74 baseline tests passed. 88 passed after changes, with no failures or skips. |
| PostgreSQL integration | The focus and community migrations and rollback-only SQL suite passed on an isolated PGlite database with a minimal auth and plans schema. Coverage includes search, opt-out, private circles, duplicate receipts, edits, deletions, cap, threshold, sharing and revocation. |
| TypeScript and lint | TypeScript passed. ESLint found zero errors and four existing image warnings in auth-ui, brand and habits. |
| Production build | Next.js production build passed with local fixture configuration. |
| Dashboard | Both light and dark themes passed page-width assertions at 320, 375, 425, 768, 1024, 1440 and 1920 pixels. |
| Browser workflows | Playwright passed Focus Mode persistence, recovery preview and cancellation, mobile navigation, notebook entry and cancellation, calendar keyboard navigation, two-tab goal refresh and timer start, pause, resume, finish and continue. |
| Accessibility | axe-core found zero violations under the tested WCAG 2 A, AA and 2.1 AA tags on both 1440px dashboards. This is a limited automated check. |

The timer regression uses a 50-minute record with a five-minute pause and duplicate delivery. It verifies the totals, subject, habit, calendar, streak and weekly report without marking the task complete. The browser exercise uses a short session and a local HTTP fixture. SQL permissions are tested separately. Live OAuth, verification email, physical phones, real-device synchronization, hosted Supabase Realtime, large production datasets and Vercel deployment were not tested. Recovery assigns flexible dates over at most 366 days. It keeps existing appointments and identifies work that cannot fit. Earlier sessions without saved preferences use the current defaults.

### Reproduce locally

Use a disposable checkout with Node 24, Python 3, curl and a compatible Chromium executable. QA packages are installed separately. The browser runner builds with local test values. Never publish its build output.

```bash
npm ci
npm test
npm run typecheck
npm run lint
QA_DIR=$(mktemp -d)
npm install --prefix "$QA_DIR" playwright-core@1.50.1 axe-core@4.14.1 @electric-sql/pglite@0.6.4
export NODE_PATH="$QA_DIR/node_modules"
export CHROME_PATH=/path/to/chromium
node tests/database.mjs
bash tests/browser/run.sh
```

## Staging, release and rollback

No new environment variables are required. Keep the existing `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Configure `SUPABASE_SECRET_KEY` or the existing `SUPABASE_SERVICE_ROLE_KEY` only on the server. Use separate staging values for Vercel Preview.

1. Review the [daily credit migration](../supabase/migrations/20270101200000_daily_credit.sql) and [buddy sharing migration](../supabase/migrations/20270101201000_buddy_sharing.sql). The first updates sc_board and adds a public pseudonym and index to sc_profiles. The second adds an RLS-protected sharing table, a restricted helper and changes to sc_read and sc_change. These depend on the preceding community and buddy-search migrations.
2. Check migration history and capture a backup, RPC definitions, owners and grants before any database change. Stop on unexpected drift. The SQL patches check for expected function text. Apply only reviewed pending migrations in timestamp order to a staging project first.
3. Connect the branch to Vercel Preview with the existing Next.js preset. Configure staging callback URLs for Supabase Auth. Run a fresh build using staging variables. Validate sign-in, email links, an existing account, a new account, privacy, timer sync across two devices and export/import. Use test data only.
4. After explicit production approval, schedule the database changes and application release together. Apply reviewed SQL in order, deploy the approved revision from a clean build using production variables, then check authentication, planner saves, the community RPCs and server logs.
5. For rollback, pause planner writes and preserve a fresh snapshot first. The previous validator can discard new optional JSON fields on save. Revert the Vercel release and restore the captured sc_read, sc_change and sc_board definitions and grants in a reviewed transaction. Keep the additive columns and private table intact. Verify privacy, plan JSON and timer history on staging before restoring normal writes. Avoid overwriting newer sessions with an old database backup.

## File inventory

### Modified (31)

- [app/api/community/route.ts](../app/api/community/route.ts)
- [app/api/focus/route.ts](../app/api/focus/route.ts)
- [app/api/planner/route.ts](../app/api/planner/route.ts)
- [app/community/board.tsx](../app/community/board.tsx)
- [app/community/circles.tsx](../app/community/circles.tsx)
- [app/community/index.tsx](../app/community/index.tsx)
- [app/community/model.ts](../app/community/model.ts)
- [app/community/validate.ts](../app/community/validate.ts)
- [app/exam-panels.tsx](../app/exam-panels.tsx)
- [app/exam-tools.ts](../app/exam-tools.ts)
- [app/exam-workspace.tsx](../app/exam-workspace.tsx)
- [app/focus/backup.tsx](../app/focus/backup.tsx)
- [app/focus/core.ts](../app/focus/core.ts)
- [app/focus/customize.tsx](../app/focus/customize.tsx)
- [app/focus/records.tsx](../app/focus/records.tsx)
- [app/focus/stats.tsx](../app/focus/stats.tsx)
- [app/focus/world.tsx](../app/focus/world.tsx)
- [app/getting-started.tsx](../app/getting-started.tsx)
- [app/goal-fields.tsx](../app/goal-fields.tsx)
- [app/habits.tsx](../app/habits.tsx)
- [app/insights.tsx](../app/insights.tsx)
- [app/layout.tsx](../app/layout.tsx)
- [app/model.ts](../app/model.ts)
- [app/page.tsx](../app/page.tsx)
- [app/planner.tsx](../app/planner.tsx)
- [app/sidebar.tsx](../app/sidebar.tsx)
- [app/study.ts](../app/study.ts)
- [tests/api.test.mjs](../tests/api.test.mjs)
- [tests/community.sql](../tests/community.sql)
- [tests/community.test.mjs](../tests/community.test.mjs)
- [tests/focus.test.mjs](../tests/focus.test.mjs)

### Added (23)

- [app/companion.css](../app/companion.css)
- [app/dashboard.tsx](../app/dashboard.tsx)
- [app/focus/reminders.ts](../app/focus/reminders.ts)
- [app/metrics.ts](../app/metrics.ts)
- [app/notebook.tsx](../app/notebook.tsx)
- [app/recovery-panel.tsx](../app/recovery-panel.tsx)
- [app/recovery.ts](../app/recovery.ts)
- [app/reporting.ts](../app/reporting.ts)
- [app/reports.tsx](../app/reports.tsx)
- [docs/STUDY-COMPANION.md](../docs/STUDY-COMPANION.md)
- [docs/review/after-1440.webp](../docs/review/after-1440.webp)
- [docs/review/after-375.webp](../docs/review/after-375.webp)
- [docs/review/before-1440.webp](../docs/review/before-1440.webp)
- [docs/review/before-375.webp](../docs/review/before-375.webp)
- [docs/review/dark-1440.webp](../docs/review/dark-1440.webp)
- [docs/review/dark-375.webp](../docs/review/dark-375.webp)
- [supabase/migrations/20270101200000_daily_credit.sql](../supabase/migrations/20270101200000_daily_credit.sql)
- [supabase/migrations/20270101201000_buddy_sharing.sql](../supabase/migrations/20270101201000_buddy_sharing.sql)
- [tests/browser/companion.mjs](../tests/browser/companion.mjs)
- [tests/browser/fixture.py](../tests/browser/fixture.py)
- [tests/browser/run.sh](../tests/browser/run.sh)
- [tests/companion.test.mjs](../tests/companion.test.mjs)
- [tests/database.mjs](../tests/database.mjs)
