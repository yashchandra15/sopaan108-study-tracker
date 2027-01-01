# Pomodoro World gap audit

Compared the January 1 specification with main at dd528e6 before implementation.

| Area | Baseline | Action |
| --- | --- | --- |
| Countdown, pause, resume, reset, skip, presets, stopwatch, Deep Work, notifications, fullscreen, mini timer, PiP | Working implementation | Reuse the same timer and worker |
| Session history, edits, CSV/JSON, dates, streaks, charts, insights, goal scoping, daily and weekly progress | Working implementation | Keep projections and server validation. Add missing comparisons and break reporting |
| Task notes, priorities, deadlines, subtasks, linked focus, estimates | Present | Add labels, order, recurrence, templates, cycle count and estimated finish |
| Focus room gallery, photo, lite and motion settings | Present | Add distinct missing scenes, appearance controls, accent themes, effects, favourites and Zen mode |
| Ambient tracks, lo-fi, noise, binaural tones, mixes | Present | Add player library, second lo-fi option, master/alarm controls and break behaviour |
| Daily, weekly, monthly, XP, records and badges | Present | Add custom challenges, completion rewards, weekly freeze option and history |
| PWA and offline timer queue | Partial | Add guest mode, task edits, offline media, backup preview and restore |
| Data storage | plans, focus_state, focus_sessions and focus_receipts already cover these entities | Use compatible optional fields. Keep browser media and guest records separate |
| Languages, privacy, public pages | Partial | Add language choices, consent and the missing pages without changing authenticated routes |
| Community / named third-party stream | External configuration | Only show verified destinations. No assumed invite or stream |

## Implementation and verification

- A single focus reducer powers the private dashboard and public guest routes. Guest records stay local until a user previews and confirms a merge into the active goal.
- Optional settings use the existing focus state. Labels, task ordering and manual imports use existing planner records. No new Supabase table, service or deployment credential is required.
- Tests exercise custom cycles, break separation, weekly freezes, labels, recurrence, embedding restrictions, import validation, the goal meter and service worker cache boundaries.
- The public guest timer provides the landing content while the root dashboard keeps its existing route. Timer controls and navigation support three languages. Detailed reports and parts of the settings remain in English.
- External players need permission. A community invitation and a named stream remain hidden unless their approved URLs are configured. Device counters are optional and local.
- A cold offline start can open the cached guest timer or the private reconnect clock. Reopening private plans requires connectivity. Browser and OS support determine installation, alerts and floating window availability.
