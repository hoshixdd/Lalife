# Lalife / Ember

A personal browser companion for everyday tasks, fitness, food, habits, and study.

## Everyday tasks

- Quick capture, plus a detail editor for dates, notes, priorities, and subtasks.
- Today includes overdue tasks. Upcoming groups future tasks by day. All includes unscheduled tasks. Done keeps completed tasks available to reopen.
- Personal, Work, Shopping, and Errands lists, with search across task names, notes, and steps.
- Daily, weekday, weekly, and monthly recurrence. Completing a recurring task schedules its next occurrence; missed occurrences are skipped. Monthly dates clamp to the next month's last day when necessary.
- A 15, 25, or 50 minute focus timer with pause, reset, task selection, and reload persistence. Completion feedback works while the app is open; it does not provide background push notifications.
- A task summary on Today, deletion with Undo, and tasks included in backup downloads and restores.

## Local development

Use Node 24 LTS (minimum 22.13), then `npm ci` and `npm run dev`.

`npm run build`, `npm run typecheck`, and `npm test` verify the project. `npm run preview` serves the built output on port 8081. The Linux `preview:restart` helper is specific to the original builder environment; on Windows use `npm run preview` directly.

The existing `ember-v1` browser storage key is preserved. Old backups without tasks restore with an empty task list and retain their existing logs. The focus timer uses `lalife-focus-v1` and is local to this browser; it is not part of backup files.

No account or shared database is added. Browser storage is specific to an origin, so export a backup before changing devices or moving to a different URL.
