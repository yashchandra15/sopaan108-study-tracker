# Sopaan108

**Every Step Counts**

Sopaan108 is a study planner for B.Tech CSE students balancing GATE 2027, coding practice and campus placements.

- GATE, DSA and placements dashboards, study sessions, goals, deadlines and notes
- Daily practice, progress and time comparisons, weekly timetable and study streaks
- Habit check-ins, count/measure goals, heatmaps and journal photo attachments
- Spaced revision suggestions with editable 1, 3, 7 and 21-day intervals
- Mock-test scores, score trend chart, weak subjects and mistake tags
- Editable GATE countdown and reminders with calendar export
- Responsive layout, original logo, dark/light/system appearance

## Tech stack

Next.js (App Router), React, TypeScript, Supabase Auth, PostgreSQL and Storage. Vercel handles the Next.js build. The app retains the planner's existing JSON data model and version checks so concurrent edits cannot silently overwrite a newer plan. Each account has its own plan and private journal images.

## Setup

### 1. Supabase

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** and run the entire [initial migration](supabase/migrations/20261229000000_initial.sql). It creates the `plans` table, enables row-level security and creates a private `journal` bucket with user-folder policies. It is safe to rerun in a fresh dedicated project.
3. Open the project's **Connect** dialog or **Settings → API Keys**. Copy the project URL and its publishable key (legacy anon key is also supported). Do not use or share the secret or service-role key.
4. In **Authentication → URL Configuration**, set Site URL to your deployed Vercel origin. Add allowed redirect URLs for `https://YOUR-VERCEL-DOMAIN/auth/callback` and `http://localhost:3000/auth/callback`. Also allow those URLs with `?next=/reset-password` appended for password recovery. Use exact origins for preview deployments you intend to test.
5. Email signup and password login work with the Supabase email provider. Leave email confirmation enabled. Ensure the confirmation and recovery templates use Supabase's standard confirmation URL and test them in the same browser that initiated the flow. Configure your own SMTP provider for production email delivery.
6. Optional Google sign-in: follow [Supabase's Google OAuth configuration guide](https://supabase.com/docs/guides/auth/social-login/auth-google). Create a Google OAuth web application, put the Supabase callback URL (`https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`) in Google's authorized redirect URIs and enable Google with the client ID and secret in Supabase. The app includes the Google button. Until Google is configured, use email sign-in.

### 2. Vercel

1. Open your existing Vercel project connected to this repository.
2. In **Settings → Environment Variables**, add:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | The project URL from Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The publishable key from Supabase |

   Apply to Production and to Preview if needed. These are public client configuration values. The security boundary is the authenticated session and Supabase RLS. No server secret is required.
3. Under **Build and Deployment**, use Next.js, the repository root directory, `npm run build`, and the default Next.js output directory. The checked-in `vercel.json` sets the framework, build and install commands. Clear any prior Output Directory override (such as `dist`).
4. Redeploy the latest commit. Next.js generates `.next/routes-manifest.json`. If the Supabase variables are missing, the deployment renders a setup screen until the variables are added and the project rebuilt.
5. Test by signing up, confirming email, signing in, adding a topic or completing a habit, refreshing, and checking that the change persisted. Test journal image upload and sign out. Data is separate for each account.

### 3. Run locally

Requires Node.js 22.13+.

```sh
npm ci
cp .env.example .env.local
```

Fill in the two Supabase settings, set up the migration and auth redirects above, then:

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

The Vercel app uses a new database and login system. The original private ChatGPT Sites data and photos stay in its original storage. A new Supabase account receives the same sample planner and habits as a new user of the Sites app. This repository contains no existing private study records or credentials. Transferring old progress would be a separate authenticated export/import operation.

Photo attachments are compressed to JPEG in the browser and limited to 3 MiB per file. They are served through an authenticated route with private, no-store caching. No privileged Supabase key is needed in the app.
