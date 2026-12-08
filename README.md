# Lalife / Ember

A personal browser companion for everyday tasks, fitness, food, habits, and study.

## Everyday tasks

- Quick capture, plus a detail editor for dates, notes, priorities, and subtasks.
- Today includes overdue tasks. Upcoming groups future tasks by day. All includes unscheduled tasks. Done keeps completed tasks available to reopen.
- Personal, Work, Shopping, and Errands lists, with search across task names, notes, and steps.
- Daily, weekday, weekly, and monthly recurrence. Completing a recurring task schedules its next occurrence; missed occurrences are skipped. Monthly dates clamp to the next month's last day when necessary.
- A 15, 25, or 50 minute focus timer with pause, reset, task selection, and reload persistence. Completion feedback works while the app is open; it does not provide background push notifications.
- Week/month task calendars, scheduled time blocks, and overlap warnings.
- Custom lists with rename and safe removal (tasks move to Personal), manual drag ordering with button alternatives, and bulk completion, moves, and rescheduling.
- Skip a recurring occurrence or edit only that occurrence / the future routine. Completed history is preserved.
- Optional in-app reminders and browser notifications checked while the app is open. System alerts require permission, a secure context, and browser support. No closed-app push scheduler is added.
- Completed focus sessions, per-task totals, seven-day statistics, and recent session history. Partial/reset timers do not count as completed sessions.
- A task summary on Today, deletion with Undo, and tasks, custom lists, and focus history included in backups.
- Share a backup file using the device share sheet where supported (download fallback), copy backup text, or restore pasted JSON for private device transfers.

## Local development

Use Node 24 LTS (minimum 22.13), then `npm ci` and `npm run dev`.

`npm run build`, `npm run typecheck`, and `npm test` verify the project. `npm run preview` serves the built output on port 8081. The Linux `preview:restart` helper is specific to the original builder environment; on Windows use `npm run preview` directly.

The existing `ember-v1` browser storage key is preserved. Old backups without tasks restore with an empty task list and retain their existing logs. The active focus timer uses `lalife-focus-v1` and is local to this browser; completed focus history is included in backups. Notification preferences and delivery receipts stay local to this browser.

No account or shared database is added. Browser storage is specific to an origin, so export a backup before changing devices or moving to a different URL.
