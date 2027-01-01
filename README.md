# Sopaan108

**Every Step Counts**

Sopaan108 is a universal, multi-goal study planner for examinations, coding practice and campus placements.

- Goal-specific subjects, dashboards, study sessions, goals, deadlines and notes (GATE, UPSC CSE, SSC CGL, banking, CAT, JEE, NEET, placements, coding, university or custom)
- Daily practice, progress and time comparisons, weekly timetable and study streaks
- Habit check-ins, count/measure goals, heatmaps and journal photo attachments
- Spaced revision suggestions with editable 1, 3, 7 and 21-day intervals
- Mock-test scores, score trend chart, weak subjects and mistake tags
- Goal-based onboarding, editable target countdown and reminders with calendar export
- Responsive layout, original logo, dark/light/system appearance

## Pomodoro World

Open **Workspace → Pomodoro World**. Pick a goal in the sidebar, choose a subject, topic or task and press **Start**. On a task or subject, **Focus** starts the timer directly. The active timer retains the original goal if you change goals. Finish or reset it before starting a different task.

### Upgrade an existing installation

1. Back up the project. With the existing plan schema in place, apply [20270101062436_pomodoro_world.sql](supabase/migrations/20270101062436_pomodoro_world.sql) once via Supabase migrations or the SQL Editor. For a new installation, complete the Supabase setup below first. The migration adds tables and a function. It leaves existing plan and catalog rows intact.
2. Configure the existing public Supabase URL and publishable key, plus a **server-only** `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`. The latter is also used by account deletion. A missing secret prevents cloud writes. Never prefix it with `NEXT_PUBLIC_`.
3. Use Node 22.13+ and run `npm ci`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, then `npm start`. Deploy the repository root with the Next.js preset. Serve over HTTPS for install, notifications, worker storage and supported floating windows.
4. On a test account, open Settings in Pomodoro World, choose a one-minute focus timer and turn off automatic starts. Finish it and verify **Synced**, a single minute in Progress, no change in syllabus completion, and no further increase during the break. Restore the preferred durations.

### Timer and tasks

- Default intervals are 25, 5 and 15 minutes. The long break follows four full focus intervals by default. Settings supports 1 to 12 rounds. Use the preset menu or save custom whole-minute durations from 1 to 240 minutes. Deep Work sets 90/15. Stopwatch counts up for at most 24 active hours.
- **Reset** discards the current interval. **Finish & save** keeps actual elapsed work. **Skip** advances and keeps elapsed work as an interruption. Pauses and breaks earn no study time. Missed deadlines are capped at the scheduled end. A wake more than 15 seconds late leaves the next phase ready for manual start.
- On the timer page, Space toggles start and pause, R resets and F toggles fullscreen outside interactive controls. A mini timer follows navigation. Document Picture-in-Picture is offered in supporting browsers. Mobile platforms can suspend web apps and delay alarms. Reopening reconciles the timestamp.
- Focus Tasks supports subtasks, priorities, deadlines and estimates. Estimates use the focus length when entered. Finishing a timer never marks an academic item complete. Completing a timed item adds no second estimate. Untimed legacy planner items keep the existing planned-minute shortcut. Additional manual minutes are separate.
- In Session History, filter by end date, status and text. Export the matching timer records as CSV or JSON. Edits can update notes, reassign work within its goal or reduce the time. Trimming removes active seconds starting at the end. Use the original Progress study log for separate manual entries.

### Data flow, recovery and privacy

- `focus_state` holds the current interval, cycle, revision and settings, including per-goal targets, freeze allowances, room selection and saved mixes. `focus_sessions` is the sole timer history. `focus_receipts` retains event IDs so retries cannot restore deleted sessions. Owner deletion cascades to all three. There are no accumulating progress counters or separate copies of timers in the plan.
- The focus route checks the authenticated identity, event schema, planner references, timestamps and expected state. The server reconstructs active intervals. The server-only commit function locks the account row, checks the revision and event ID, and rejects overlap. RLS scopes reads to the owner. Client roles have no direct write permission. Goals and items retain their plan IDs. Subjects use the planner's existing goal-scoped names and session snapshots retain original labels.
- A Web Worker wakes the timer, with an interval fallback. Web Locks, storage events and version checks coordinate tabs. Realtime signals other devices when the publication exists. Visible clients also check every 30 seconds and on return. Keep system clocks accurate. Conflicting simultaneous timers are rejected and flagged for review. Timers measure reported activity, not proof of attention.
- Once opened online, the planner can keep running through network interruptions. Timer actions are queued in account-scoped browser storage. Reconnect while signed in to the same account to sync. Keep the tab open until **Synced** before clearing site data. A cold offline launch shows a small clock and reconnect control. The service worker does not cache private HTML, journal photos or API responses. Offline task edits wait for the matching plan version. If the remote version has changed, download your local copy and review it before choosing the online plan. Browser storage quotas apply. Clear site data after sign-out on a shared computer.
- Calendar boundaries follow the existing Asia/Kolkata timezone and Monday weeks. A focus interval crossing midnight contributes only its active seconds to each day. Counts belong to the day an interval ends. Daily percentage divides actual study minutes by the selected goal's daily minutes, with the visual bar capped at 100%. Weekly target is seven daily targets. Manual logs and timer time contribute to study progress. Task and syllabus completion are independent.
- XP, badges, challenges and records are derived from server-confirmed timer records for the selected goal. One XP per full minute plus five per completed Pomodoro. Levels advance every 500 XP. Choose a freeze allowance per streak or one freeze per Monday–Sunday week. A freeze bridges a missed day without adding a study day or earning consecutive-day badges. The linked study habit uses its own target. A manually overridden habit day retains the override until cleared. The score counts completed habits only.
- The fourteen SVG rooms are original generated vector illustrations. Regenerate with `node scripts/focus-art.mjs`. Ten supplied WebP rooms follow them at IDs 14–23 with local 480 px previews. Append new entries to `app/focus/rooms.ts` to preserve saved IDs. Signed-in users sync the last selection, optional default, favourites and appearance through the existing focus settings. The pinned room returns when the timer becomes idle. Reset to original clears the pin and restores Mountain Retreat. Changing rooms preserves the audio mix. Personal uploads stay on their device. Ten original generated audio loops are included in `public/focus`. Web Audio creates white, brown and pink noise and stereo 6 Hz and 10 Hz beat options. Use headphones for stereo beats. Audio starts through user interaction. Custom room photos up to 1 MB stay on the device. Selecting a room loads a matching mix.

### Guest timer, appearance and data

- Open `/timer` without an account. The public stopwatch, study, aesthetic and preset pages use the same timer engine and local guest history. Guests can change their daily target in Challenges. The main dashboard continues to use signed-in plans. The install guide is at `/install`.
- Visit the guest timer online once to cache the public shell. The service worker stores public scripts, styles, the default room and subsequently requested room and sound files. Private routes require a connection to reopen. Download backups before clearing browser data.
- Add labels, templates and recurrence in the task editor. Use drag and drop or the arrow buttons to reorder. Estimated finish assumes uninterrupted rounds and scheduled breaks. Changes to a goal's target recalculate daily stars and target rates. Completed and skipped breaks contribute elapsed time to a separate ledger from this release forward.
- In Pomodoro World settings, back up the selected goal as JSON. Review the preview before merging into a goal. Guest import reads this browser’s guest records. Imports preserve existing task IDs and skip overlapping timer sessions. Imported sessions are manual minutes, excluded from XP, verified history, streak rewards and break statistics. Music and preference imports are separate choices.
- Choose English, Hindi or Catalan for the timer controls and navigation. Some settings, reports and planner text remain in English. Enable the optional local counters in Device privacy. The app sends no diagnostic events to a third party.
- Playback of external links uses an allowlisted YouTube or Spotify player after permission. Local mix controls apply only to built-in sounds. The optional environment values `NEXT_PUBLIC_SOPAAN_DISCORD_URL` and `NEXT_PUBLIC_CLAUDE_FM_URL` enable a verified community invitation and a YouTube station respectively. Omit them when no approved destinations are available.

### Verification

`tests/focus.test.mjs` covers the two-Pomodoro 50-minute example, pause/reload, missed deadlines, auto transitions, cancellation, partial and stopwatch sessions, IST midnight, offline replay and concurrency, goal changes, account boundaries, API retries, history corrections, streaks, habit consistency and rendering of all ten destinations. The route tests use isolated adapters. Before releasing on a new host, check sign-in with two accounts, browser install and offline reopen, two-device sync, fullscreen, notifications, sound and Picture-in-Picture on supported devices.

## Tech stack

Next.js (App Router), React, TypeScript, Supabase Auth, PostgreSQL and Storage. Vercel handles the Next.js build. The app retains the planner's existing JSON data model and version checks so concurrent edits cannot silently overwrite a newer plan. Each account has its own plan and private journal images.

## Setup

### 1. Supabase

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor**. If this is a fresh project, run the [initial migration](supabase/migrations/20261229000000_initial.sql). For both new and existing projects, run the standalone additive [account-deletion repair migration](supabase/migrations/20261229185716_account_deletion_repair.sql). It installs the deletion marker, restrictive write checks, a database preflight and refreshes the PostgREST schema cache. It is safe even if the earlier deletion migration has already run; it does not reset or delete plans or photos. Then run the [private helper hardening migration](supabase/migrations/20261229190039_account_deletion_private_helper.sql), which moves the RLS-only helper outside the exposed API schema without changing user records. Run `select public.sopaan_account_deletion_ready();` as the SQL Editor administrator and verify it returns true. Do not run the initial migration again on a configured project.
3. Open the project's **Connect** dialog or **Settings → API Keys**. Copy the project URL and its publishable key (legacy anon key is also supported). Never put a secret or service-role key in a NEXT_PUBLIC_ variable.
4. In **Authentication → URL Configuration**, set Site URL to your deployed Vercel origin. Add allowed redirect URLs for `https://YOUR-VERCEL-DOMAIN/auth/callback` and `http://localhost:3000/auth/callback`. Also allow those URLs with `?next=/reset-password` appended for password recovery. Use exact origins for preview deployments you intend to test.
5. Email signup and password login work with the Supabase email provider. Leave email confirmation enabled. Keep the confirmation template using Supabase's standard confirmation URL. For password recovery, follow the email template instructions below. Configure your own SMTP provider for production email delivery.
6. Optional Google sign-in: follow [Supabase's Google OAuth configuration guide](https://supabase.com/docs/guides/auth/social-login/auth-google). Create a Google OAuth web application, put the Supabase callback URL (`https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`) in Google's authorized redirect URIs and enable Google with the client ID and secret in Supabase. The app includes the Google button. Until Google is configured, use email sign-in.

### 2. Vercel

1. Open your existing Vercel project connected to this repository.
2. In **Settings → Environment Variables**, add:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | The project URL from Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The publishable key from Supabase |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key (or existing `SUPABASE_SERVICE_ROLE_KEY` instead) for focus sync and account deletion |

   Apply to Production and to Preview if needed. The security boundary is the authenticated session and Supabase RLS. Only the NEXT_PUBLIC_ variables are client-visible; the privileged key must be a server-only Secret. If the existing Supabase integration already provides SUPABASE_SERVICE_ROLE_KEY, do not duplicate it.
3. Under **Build and Deployment**, use Next.js, the repository root directory, `npm run build`, and the default Next.js output directory. The checked-in `vercel.json` sets the framework, build and install commands. Clear any prior Output Directory override (such as `dist`).
4. Redeploy the latest commit. Next.js generates `.next/routes-manifest.json`. If the Supabase variables are missing, the deployment renders a setup screen until the variables are added and the project rebuilt.
5. Test by signing up, confirming email, signing in, adding a topic or completing a habit, refreshing, and checking that the change persisted. Test journal image upload and sign out. Data is separate for each account.

### 3. Run locally

Requires Node.js 22.13+.

```sh
npm ci
cp .env.example .env.local
```

Fill in the Supabase settings, set up the migration and auth redirects above, then:

```sh
npm run dev
```

Open http://localhost:3000. On Windows PowerShell, use `Copy-Item .env.example .env.local` for the second command.

```sh
npm test
npm run typecheck
npm run build
npm start
```

## Data and migration from the original Sites app

The Vercel app uses a new database and login system. The original private ChatGPT Sites data and photos stay in its original storage. New Supabase accounts choose preparation goals, editable subjects, dates and daily targets. Existing Supabase plans are normalized on read and saved in the same JSONB row on the next successful edit. Stable item and habit IDs are retained, each legacy track becomes a separate goal, and the old selected track remains active. Legacy shared manual or revision habits remain shared. The GATE fallback date is a legacy planning value, not an official exam schedule. This repository contains no existing private study records or credentials. Transferring old progress would be a separate authenticated export/import operation.

Photo attachments are compressed to JPEG in the browser and limited to 3 MiB per file. They are served through an authenticated route with private, no-store caching. The authenticated account-deletion and focus server routes use a privileged key. The key must never appear in client code, screenshots or commits.

## New features: configuration and acceptance tests

### Sign-in and onboarding
- Open /login on desktop and mobile, sign in with email, test the password visibility and theme buttons, and check the secondary Create account button.
- After confirmation or first Google sign-in, choose one or more of eleven preparation-goal types, target dates, daily study targets and editable subject templates. Custom examinations start empty unless a template is selected. No fabricated topic tasks or test scores are added. Select a goal in the sidebar and add the subjects and topics you need.
- Use Settings → Manage goals to edit the goal, date, daily target, selected subjects, archive/restore goals, and switch the active workspace. Existing progress is preserved; removed subjects remain accessible in All topics, and generated habit targets stay unchanged when the daily study target changes. Compare preparation across subjects or, explicitly, across unarchived goals via Prep balance. Existing users need no onboarding reset.
- Test independently with a previous account containing progress. The existing version-checking mechanism remains in use.

### Password recovery
In Supabase Authentication → URL Configuration, keep your exact production Site URL and existing callback allowlist. Allow the exact callback and callback query variants on production and trusted test origins, including the SDK-generated `sb_flow_id` parameter (for example, `https://sopaan108-study-tracker.vercel.app/auth/callback**`). Do not allow untrusted origins.
In Authentication → Email Templates → Reset password, keep the default template for same-browser PKCE recovery, or (recommended for cross-browser recovery) use a one-time token hash link:

```html
<h2>Reset your Sopaan108 password</h2>
<p>Use this link to choose a new password.</p>
<p><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&amp;type=recovery">Reset password</a></p>
<p>Or enter this verification code on the password reset page: <strong>{{ .Token }}</strong></p>
```

If recovery emails fail with SMTP 535, verify that the sender address and SMTP username match the sending mailbox and update its SMTP credential in Authentication → Emails → SMTP settings. For Gmail SMTP, use an app password from that same Google account (2-Step Verification is required), never its regular password. A transactional email provider is recommended for public production applications.

Use the actual deployed Site URL in Supabase. For development, use a separate test project or an appropriate Site URL. The app supports both the standard same-browser PKCE and the token-hash recovery callback. The token-hash route now shows the new-password form immediately. The link or email verification code is verified and the password is updated in the same server request, so email link scanners do not consume it on GET and a subsequent redirect cannot lose the recovery session. If a password policy rejects the password after successful verification, the user can correct the password without entering the code again. The code option requires the recovery template to contain `{{ .Token }}`. The user sees a success screen with an explicit sign-in button after the update. Disable SMTP click tracking/link rewriting. The token-hash template enables recovery in another browser or device. Reset links are governed by Supabase's configured expiry; after a valid callback the app allows 15 minutes to set the password. Test the email delivery, valid link, password mismatch, weak password, link reuse, expiry, and sign-in with the new password. The app suppresses account-specific errors for failed sign-in and does not bypass Supabase's duplicate-email protection.

### Account deletion and privacy
Run both account-deletion migrations before redeploying; confirm the database preflight returns true. Ensure Vercel Production has the correct project’s server-only secret or service-role key. A recent verified password or OAuth sign-in (within 15 minutes) is required; refresh alone is insufficient. The route refuses to delete if the admin credential or migration is missing. Use **a disposable test account**: create tasks, notes and habits and upload a journal photo, then Settings → Delete my account, type DELETE, and confirm. Verify that the user, plan row and journal files are gone and a second disposable test account remains unaffected. Do not test deletion on a real user. Logs include a safe request reference, stage and error code to diagnose missing migrations, privileges or storage failures; they never log secrets or photos. If deletion is interrupted, retry from the same account; new plan/photo writes remain blocked while deletion is pending. Backups, exported files and provider logs are not handled by the in-app deletion process.
The public /privacy page is based on source behavior. Before making it public, review the marked unknowns (privacy contact, applicable requirements, provider setup, retention, backups, and regions) and update the notice with verified details.

### Detailed examination catalog

The NABARD Grade A (RDBS General) dataset is versioned in `data/exams/nabard-grade-a-rdbs-general.json`. It includes 128 study topics, the reported 2026–27 phase dates, a 260 + 40 hour study plan, 2021–2025 cutoffs and PYQ folder references, exam pattern, eligibility, topic analysis, career notes and study resources. Dates and cutoffs are reported in the supplied dataset and require official verification. PYQ entries use shared folders because the dataset does not contain individual file URLs.

To add another detailed exam, put a compatible JSON dataset in `data/exams/` and register it in `app/exams.ts`. Its goal name, subjects, default dates, import, dashboard, chart, resources and study plan are generated from the catalog. Regular/custom exam templates continue to work without detailed datasets.

Personal topic completion, phase-date overrides, subject hour targets, habits, sessions, and mock/revision records use the existing per-owner `plans.data` JSONB field. Optional catalog settings and stable syllabus IDs are backwards compatible; no database migration or new environment variables are required. Existing plans are not backfilled or changed automatically. Within Manage goals, add a separate NABARD goal (do not convert an unrelated goal). Restore missing template topics from Exam details if needed. Checking an imported topic records completion without fabricating study minutes; use Log session to record actual time. Section-level topic counts refer to the selected catalog subjects, with user-added tasks available under Syllabus.

## GATE CSE preparation workspace

From onboarding select **GATE CSE** (the full catalog). Existing basic GATE goals can be upgraded in **Manage goals → Upgrade to GATE CSE**; the upgrade retains task IDs, notes, completion dates, sessions and habits. Clear subject aliases (DBMS, Computer Architecture and Programming & Data Structures) are mapped to the full subject labels. Only unambiguous matching legacy topics are linked to canonical syllabus IDs; other legacy topics remain personal topics. NABARD and other goals are unchanged.

- The revised 2027 IIT Madras CS and GA PDFs are the curriculum references. The 153 study units span 12 subjects and 35 chapters. Priority/difficulty and recommended hour budgets are editorial study guidance, not official marks or forecasts. The GfG article provides estimated subject ranges and frequently tested areas; both maths modules share the same range, while the official mathematics allocation is 13 marks combined. Topics excluded from the revised syllabus are not counted as required.
- The official tentative 2027 CS dates are February 6 (CS1/CS2) and February 7 (CS3). Confirm the date on the admit card. For 2028 and subsequent years select the target year and enter a manual date until the official schedule is known. The 2027 syllabus is explicitly a reference for future cycles, not a confirmation of future syllabi.
- The syllabus workspace supports topic completion, lecture/notes/PYQ checklists, editable priority and difficulty, resource URL, personal notes, and linked study sessions. Completing a new GATE topic creates a five-review series at +1/+3/+7/+15/+30 days; edit or remove individual revision tasks in the existing queue. Review priority uses actual logged subject/topic mistakes and question accuracy.
- Use PYQs to log subject, paper year, session/question range, correct/incorrect/skipped counts, bookmarks and mistakes. The official download page contains year tabs and answer keys; the app links to that page rather than copying question content. The full mock option validates 65 questions, the 15/13/72 marks split, and all 100 available marks. It computes penalties in exact thirds before display rounding. Sectional mocks still use the existing score form.
- The smart planner previews schedules against the target date and daily available hours while preserving existing scheduled and completed work, reserving revision time, and ranking topics using priority, difficulty, linked PYQ accuracy and mock mistakes. Apply the preview to populate the existing timetable. The 700-hour default budget is editable guidance, not a required number of hours.
- Progress shows logged weekly/monthly hours, topic completion, PYQ accuracy and review/streak statistics. Mock charts continue to support tagged mistakes and now accommodate negative net scores.

### Shared exam data and security

The versioned JSON catalogs in `data/exams/` are the deployment's deterministic curriculum reference. `app/exams.ts` is the shared registry; feature flags activate topic details, priority topics, structured mocks, PYQ analytics, auto-revision and smart planning for supported catalogs. To add another detailed exam, prepare its source-labelled JSON, register its kind and enable the appropriate tools. Future exam-specific scoring models can extend the structured-mock engine rather than adding unrelated dashboard cards.

Migration `20261230090257_shared_exam_catalog_gate_cse.sql` creates read-only shared `exam_catalogs`, `exam_subjects`, `exam_chapters`, and `exam_topics` tables and seeds both GATE and NABARD with stable composite keys. `node scripts/seed-exam-catalog.mjs` outputs repeatable upsert SQL for the versioned datasets. Authenticated users can read the shared catalog but cannot modify it; unauthenticated users receive no table access. The deployment bundles the reviewed catalog for safe deterministic UI and onboarding (the DB catalog is its synchronized shared relational copy). User-specific settings, task snapshots, notes, topic flags, test results and revision history remain in the original `plans.data` JSONB under the existing owner RLS, optimistic version control and account-deletion cascade. No existing user row is reset or rewritten by the catalog migration; stable syllabus IDs reference the shared concepts independently of a user's task ID. Neither admin credentials nor new environment variables are needed.

### Changing examination type in Manage goals

Edit a goal and use the **Exam type** dropdown (or select **Change current exam**). Choosing a different exam prepares a separate goal with its own template. **Save & open exam** creates and selects it, leaving the previous exam's records intact. If a goal of that exam type already exists, open or restore it to continue its saved progress instead. Editing the display name changes only the label; it never swaps catalogs.

## Sopaan Community

Study Together. Stay Consistent. Rise Together.

The planner sidebar opens Community Overview, Study Circles, Rank Board, Focus Together, Study Buddies and Focus Challenges. Direct links use the dashboard fragments `#community`, `#circles`, `#rank-board`, `#focus-together`, `#buddies` and `#challenges`. The community is for signed-in accounts. Guest timers and imports remain separate.

### Setup and privacy

Apply the two community migrations in order after Pomodoro World. The app uses its existing Supabase settings and server secret. Community RPC calls are restricted to the server role. The Next.js handler authenticates the account, checks the selected goal and validates each command. The only subscriber grants are for the user’s own enrollment and a version signal shared with that cohort. The scoped enrollment function reads exam metadata and locks the plan without granting direct plan access to the API role. These changes require no new third-party services.

- Users create a profile and enroll separately for each exam. Sharing and ranking start switched off. The goal supplies the exam type and target year. For a generic goal, confirm the specific exam or branch. Matching uses normalized spelling. One goal per account can represent a given cohort. GATE CSE and the legacy GATE goal with the CSE paper share a pool.
- The public username is permanent. Use a pseudonym if preferred. Private profiles remain identifiable by username in joined circles. Shared hours plus ranking permission are required to appear on other students’ boards. Discoverability controls exam-wide visibility. Friends-only sharing further restricts the audience. Blocks hide activity in both directions. Task titles and subjects are separately opt-in. Account emails, journal content and session notes are excluded from community responses.
- Public circles are discoverable within the exam cohort. Private membership requires a 30-day code or a seven-day buddy invitation. Rotate a code to invalidate existing links. Invitation codes travel in the URL fragment. Joining always requires an explicit action. Circles have up to 100 members. Administrators can transfer control, appoint moderators and change targets. Moderators can manage members, publish announcements and create challenges. Reports are stored for site operators to review in the restricted sc_reports table.
- Shared study totals are recomputed from eligible timer history of currently visible participants, including eligible days before joining. Participants may see different totals depending on privacy choices. A goal’s target determines the daily completion percentage. Changes to that target also affect achievement calculations. Achievements and streaks derive from the credit ledger so edits and deletions cannot leave stale awards.

### Competitive time and live rooms

The original focus transaction owns timer writes and prevents duplicate IDs and overlapping intervals. A start receipt and a day-by-day credit ledger add competition checks. Existing validated history is retained. New starts must reach the server within 60 seconds of their reported start. An uninterrupted span over eight hours, an invalid duration or a day exceeding 16 active hours is excluded from competitive totals. Breaks, pauses, manual entries and imports never contribute. Personal records continue independently. A timer measures elapsed activity and cannot verify attention.

Rank uses exact active milliseconds with shared ranks for ties. Other measures include rounds, active days, current streak, daily target percentage and completed weekly challenges. Period comparisons use the prior calendar period in IST, with all-time movement measured against last Sunday. Today's goal, current streak and weekly challenge metrics have their own fixed windows. Weeks start Monday. The top 100 and the viewer’s own result are returned separately.

A synchronized round opens a 30-second window to opt in. Each participating tab starts a separate 25-minute Pomodoro using the existing engine. The room does not award time by attendance. Remaining on the room screen while waiting is required. Suspended devices may miss a synchronized start. Room status uses optional presence with a 65-second expiry, Supabase Realtime refresh signals and foreground polling as fallback.

### Verification

Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`. The database integration checks in `tests/community.sql` run inside a rolled-back transaction. They exercise membership authorization, tied ranks, different years, opt-out, blocking, retries, overlaps, offline receipts, history edits and deletion under the API role. Use an isolated Supabase project with the same migrations for development.
