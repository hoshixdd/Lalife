import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanTasks,
  cleanTaskLists,
  cleanFocusHistory,
  nextTaskDate,
  toggleLifeTask,
  skipLifeTask,
  editTaskSeries,
  reorderLifeTasks,
  taskReminder,
  taskOverlaps,
  taskCalendarDates,
} from "../src/lib/ember/tasks.ts";

const task = {
  id: "a",
  series: "a",
  title: "Shop",
  notes: "",
  due: "2026-12-04",
  list: "shopping",
  repeat: "weekdays",
  priority: "normal",
  subtasks: [{ id: "s", title: "Milk", done: true }],
  completedAt: null,
};
test("recurrence handles weekends, month ends, leap years, and missed days", () => {
  assert.equal(nextTaskDate("2026-12-04", "weekdays"), "2026-12-07");
  assert.equal(nextTaskDate("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(nextTaskDate("2028-01-31", "monthly"), "2028-02-29");
  const rows = toggleLifeTask([task], "a", "2026-12-07", "b");
  assert.equal(rows[1].due, "2026-12-08");
  assert.equal(rows[1].subtasks[0].done, false);
  assert.ok(rows[0].completedAt);
  assert.equal(task.completedAt, null);
});
test("reopening and completing an occurrence never duplicates its successor", () => {
  const rows = toggleLifeTask([task], "a", "2026-12-07", "b");
  const reopened = toggleLifeTask(rows, "a", "2026-12-07", "c");
  assert.equal(reopened[0].completedAt, null);
  assert.equal(toggleLifeTask(reopened, "a", "2026-12-07", "d").length, 2);
});
test("one-off tasks complete without creating another task", () => {
  assert.equal(toggleLifeTask([{ ...task, repeat: "none" }], "a", "2026-12-07", "b").length, 1);
});
test("old backups and malformed task rows normalize safely", () => {
  assert.deepEqual(cleanTasks(undefined), []);
  assert.deepEqual(cleanTasks([null, {}, { id: "bad", title: " " }]), []);
  const rows = cleanTasks([
    { ...task, due: "2026-02-30", list: "unknown", priority: "urgent" },
    task,
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].due, "");
  assert.equal(rows[0].repeat, "none");
  assert.equal(rows[0].list, "personal");
  assert.equal(rows[0].priority, "normal");
});

test("recompleting an older occurrence keeps the existing pending successor", () => {
  const rows = toggleLifeTask([task], "a", "2026-12-07", "b");
  const reopened = toggleLifeTask(rows, "a", "2026-12-10", "c");
  assert.equal(toggleLifeTask(reopened, "a", "2026-12-10", "d").length, 2);
});

test("custom lists survive normalization and unknown lists fall back safely", () => {
  const lists = cleanTaskLists([
    { id: "list-home", name: "  Home  " },
    { id: "list-home", name: "Duplicate" },
    { id: "personal", name: "Override" },
    null,
  ]);
  assert.deepEqual(lists, [{ id: "list-home", name: "Home" }]);
  assert.equal(cleanTasks([{ ...task, list: "list-home" }], lists)[0].list, "list-home");
  assert.equal(cleanTasks([{ ...task, list: "list-missing" }], lists)[0].list, "personal");
  const generated = cleanTaskLists([{ id: "list_generated123", name: "Travel" }]);
  assert.equal(generated.length, 1);
  assert.equal(cleanTasks([{ ...task, list: generated[0].id }], generated)[0].list, "list_generated123");
});

test("old task backups get safe defaults for times and reminders", () => {
  const clean = cleanTasks([task])[0];
  assert.equal(clean.dueTime, "");
  assert.equal(clean.reminderMin, null);
  assert.equal(clean.durationMin, 30);
  const invalid = cleanTasks([{ ...task, dueTime: "25:00", reminderMin: 0 }])[0];
  assert.equal(invalid.reminderMin, null);
});

test("skipping a recurring occurrence advances it without recording a completion win", () => {
  const rows = skipLifeTask([task], "a", "2026-12-07", "b");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].skipped, true);
  assert.equal(rows[1].skipped, false);
  const reopened = toggleLifeTask(rows, "a", "2026-12-07", "c");
  assert.equal(reopened[0].skipped, false);
});

test("a single occurrence edit leaves the next routine intact", () => {
  const edited = {
    ...task,
    title: "Special errand",
    due: "2026-12-09",
    dueTime: "17:00",
    recurrenceBase: { ...task, dueTime: "09:00" },
  };
  const rows = toggleLifeTask([edited], "a", "2026-12-07", "b");
  assert.equal(rows[1].title, "Shop");
  assert.equal(rows[1].dueTime, "09:00");
  assert.equal(rows[1].due, "2026-12-08");
  assert.equal(rows[1].recurrenceBase, undefined);
});

test("series edits update pending occurrences while preserving completed history", () => {
  const rows = [
    task,
    { ...task, id: "b", due: "2026-12-08" },
    { ...task, id: "c", completedAt: 1000 },
  ];
  const edited = editTaskSeries(rows, { ...task, title: "New routine", dueTime: "10:00" });
  assert.equal(edited[1].title, "New routine");
  assert.equal(edited[1].due, "2026-12-08");
  assert.equal(edited[2].title, "Shop");
});

test("manual ordering changes order without changing task content or completion", () => {
  const rows = [
    task,
    { ...task, id: "b", order: 1 },
    { ...task, id: "c", order: 2, completedAt: 1000 },
  ];
  const result = reorderLifeTasks(rows, "c", "a");
  assert.deepEqual(
    result.map((t) => t.id),
    ["c", "a", "b"],
  );
  assert.equal(result[0].completedAt, 1000);
  assert.equal(rows[0].order, undefined);
});

test("reminders use local wall-clock time and ignore completed or untimed tasks", () => {
  assert.equal(taskReminder(task), null);
  const timed = { ...task, dueTime: "09:30", reminderMin: 15 };
  assert.equal(taskReminder(timed).at, new Date("2026-12-04T09:15:00").getTime());
  assert.equal(taskReminder({ ...timed, completedAt: 1000 }), null);
});

test("calendar grid crosses year boundaries and includes leap day", () => {
  const week = taskCalendarDates("2027-01-01", "week");
  assert.equal(week.length, 7);
  assert.equal(week[0], "2026-12-28");
  assert.equal(week.at(-1), "2027-01-03");
  assert.ok(taskCalendarDates("2028-02-10", "month").includes("2028-02-29"));
});

test("time blocks flag overlaps but allow adjacent appointments", () => {
  const first = { ...task, dueTime: "09:00", durationMin: 30 };
  const adjacent = { ...first, id: "b", dueTime: "09:30" };
  assert.equal(taskOverlaps([first, adjacent], first), false);
  assert.equal(taskOverlaps([first, { ...adjacent, dueTime: "09:15" }], first), true);
});

test("focus history rejects corrupt records and deduplicates restored sessions", () => {
  const session = { id: "focus-1", taskId: "a", title: "Shop", seconds: 1500, completedAt: 1000 };
  assert.deepEqual(
    cleanFocusHistory([session, session, { ...session, id: "bad", seconds: -1 }, null]),
    [session],
  );
});
