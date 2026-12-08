import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanDayPlans,
  planTasks,
  suggestPriorities,
  findPlanSpace,
  weeklyRecap,
  companionProgress,
  searchLife,
} from "../src/lib/ember/life-hub.ts";
const noon = (day) => new Date(2026, 11, day, 12).getTime();
const task = (id, patch = {}) => ({
  id,
  series: id,
  title: `Task ${id}`,
  notes: "",
  list: "personal",
  priority: "normal",
  due: "2026-12-08",
  repeat: "none",
  subtasks: [],
  completedAt: null,
  ...patch,
});
const base = {
  tasks: [],
  routines: [],
  workouts: [],
  meals: [],
  focusHistory: [],
  habits: [{ id: "water", target: 8 }],
  habitLogs: [],
  usingSample: false,
};
test("priority suggestions keep choices and completed picks, order due dates, and leave future tasks alone", () => {
  const tasks = [
    task("future", { due: "2026-12-09", priority: "high" }),
    task("any", { due: "", priority: "high" }),
    task("today"),
    task("old", { due: "2026-12-01" }),
    task("done", { completedAt: noon(8) }),
    task("chosen", { due: "2026-12-10" }),
  ];
  assert.deepEqual(suggestPriorities(tasks, "2026-12-08", ["chosen"]), ["chosen", "old", "today"]);
  assert.deepEqual(suggestPriorities(tasks, "2026-12-08", ["done", "old"]), [
    "done",
    "old",
    "today",
  ]);
  assert.deepEqual(suggestPriorities(tasks, "2026-12-08", []), ["old", "today", "any"]);
  assert.deepEqual(suggestPriorities(tasks, "invalid", []), []);
  assert.equal(tasks[0].due, "2026-12-09");
});
test("space finder avoids all existing blocks, preserves chosen times and recurring defaults without mutation", () => {
  const tasks = [
    task("meeting", { dueTime: "09:00", durationMin: 60 }),
    task("done", { dueTime: "10:30", durationMin: 30, completedAt: noon(8) }),
    task("pinned", { dueTime: "11:30", durationMin: 30 }),
    task("walk", { repeat: "daily", due: "2026-12-07" }),
    task("read"),
  ];
  const slots = {
    pinned: { time: "11:30", minutes: 30 },
    walk: { time: "", minutes: 20 },
    read: { time: "", minutes: 30 },
  };
  const before = structuredClone({ tasks, slots });
  const result = findPlanSpace(tasks, "2026-12-08", ["pinned", "walk", "read"], slots, {
    start: "09:00",
    end: "14:00",
    gap: 10,
  });
  assert.deepEqual(result.added, ["walk", "read"]);
  assert.equal(result.slots.walk.time, "12:10");
  assert.equal(result.slots.read.time, "12:40");
  assert.deepEqual({ tasks, slots }, before);
  assert.equal(result.slots.pinned.time, "11:30");
  const saved = planTasks(tasks, "2026-12-08", ["pinned", "walk", "read"], result.slots);
  assert.equal(saved.tasks.find((t) => t.id === "walk").recurrenceBase.due, "2026-12-07");
});
test("space finder tries alternate task orders to use fragmented time", () => {
  const tasks = [
    task("short"),
    task("long", { durationMin: 60 }),
    task("block", { dueTime: "10:00", durationMin: 30 }),
  ];
  const result = findPlanSpace(
    tasks,
    "2026-12-08",
    ["short", "long"],
    {},
    { start: "09:00", end: "11:00", gap: 0 },
  );
  assert.equal(result.slots.long.time, "09:00");
  assert.equal(result.slots.short.time, "10:30");
});
test("space finder fails atomically, validates its window and never changes already timed priorities", () => {
  const tasks = [task("a"), task("b")],
    slots = { a: { time: "", minutes: 60 }, b: { time: "10:00", minutes: 30 } };
  assert.ok(
    findPlanSpace(tasks, "2026-12-08", ["a", "b"], slots, { start: "09:00", end: "10:00", gap: 10 })
      .error,
  );
  assert.equal(slots.a.time, "");
  for (const window of [
    { start: "12:00", end: "09:00", gap: 0 },
    { start: "24:00", end: "09:00", gap: 0 },
    { start: "09:00", end: "18:00", gap: -1 },
  ])
    assert.ok(findPlanSpace(tasks, "2026-12-08", ["a"], slots, window).error);
  assert.deepEqual(
    findPlanSpace(tasks, "2026-12-08", ["b"], slots, { start: "09:00", end: "18:00", gap: 10 })
      .added,
    [],
  );
  assert.ok(
    findPlanSpace(tasks, "2026-12-08", ["missing"], slots, {
      start: "09:00",
      end: "18:00",
      gap: 10,
    }).error,
  );
});
test("day-plan imports validate dates, deduplicate picks and preserve latest date entry", () => {
  assert.deepEqual(
    cleanDayPlans([
      { date: "2026-02-30", picks: ["a"] },
      { date: "2026-12-08", picks: ["a", "a", null, "b", "c", "d"] },
      { date: "2026-12-09", picks: ["x"] },
    ]),
    [
      { date: "2026-12-08", picks: ["a", "b", "c"] },
      { date: "2026-12-09", picks: ["x"] },
    ],
  );
});
test("planning preserves future recurring defaults without mutating input", () => {
  const t = task("a", { repeat: "weekly", due: "2026-12-07", dueTime: "09:00" });
  const result = planTasks([t], "2026-12-08", ["a"], { a: { time: "10:00", minutes: 45 } });
  assert.equal(result.tasks[0].due, "2026-12-08");
  assert.equal(result.tasks[0].recurrenceBase.due, "2026-12-07");
  assert.equal(result.tasks[0].recurrenceBase.dueTime, "09:00");
  assert.equal(t.due, "2026-12-07");
});
test("planner rejects stale tasks, too many priorities, invalid times and midnight spill", () => {
  const ts = ["a", "b", "c", "d"].map((id) => task(id));
  assert.ok(planTasks(ts, "2026-12-08", ["missing"], {}).error);
  assert.ok(planTasks(ts, "2026-12-08", ["a", "b", "c", "d"], {}).error);
  assert.ok(planTasks(ts, "2026-12-08", ["a"], { a: { time: "25:00", minutes: 30 } }).error);
  assert.ok(planTasks(ts, "2026-12-08", ["a"], { a: { time: "23:30", minutes: 60 } }).error);
});
test("editing today’s priorities keeps a completed priority and its timestamp intact", () => {
  const done = task("a", { completedAt: noon(8) });
  const result = planTasks([done, task("b")], "2026-12-08", ["a", "b"], {});
  assert.equal(result.tasks[0], done);
  assert.deepEqual(result.plan.picks, ["a", "b"]);
});
test("weekly recap uses inclusive local dates, excludes skips and duplicate habit goals", () => {
  const data = {
    ...base,
    tasks: [
      task("a", { completedAt: noon(2) }),
      task("b", { completedAt: noon(8) }),
      task("c", { completedAt: noon(9) }),
      task("d", { completedAt: noon(8), skipped: true }),
    ],
    habitLogs: [
      { habitId: "water", date: "2026-12-08", value: 8 },
      { habitId: "water", date: "2026-12-08", value: 9 },
      { habitId: "water", date: "2026-12-07", value: 4 },
    ],
    focusHistory: [{ completedAt: noon(3), seconds: 1500 }],
  };
  const recap = weeklyRecap(data, "2026-12-08");
  assert.equal(recap.tasks, 2);
  assert.equal(recap.habits, 1);
  assert.equal(recap.minutes, 25);
  assert.equal(recap.activeDays, 3);
});
test("companion progress excludes sample health, skipped tasks and repeated habit logs", () => {
  const data = {
    ...base,
    usingSample: true,
    tasks: [task("x", { completedAt: noon(8), skipped: true })],
    habitLogs: [{ habitId: "water", date: "2026-12-08", value: 8 }],
  };
  assert.equal(companionProgress(data).points, 0);
  const progress = companionProgress({
    ...data,
    usingSample: false,
    tasks: [task("a", { completedAt: noon(8) }), task("b", { completedAt: noon(8) })],
  });
  assert.equal(progress.points, 3);
  assert.equal(progress.level, 1);
});
test("search covers task notes and steps, routines, workouts and meals, without mutating logs", () => {
  const data = {
    ...base,
    tasks: [task("a", { notes: "Evening RESET" })],
    routines: [{ id: "r", name: "Weekend", steps: ["Reset your desk"] }],
    workouts: [{ id: "w", name: "Reset run", notes: "", date: "2026-12-08" }],
    meals: [{ id: "m", name: "Reset smoothie", date: "2026-12-08", slot: "snack", kcal: 100 }],
  };
  assert.deepEqual(
    searchLife(data, "reset").map((r) => r.kind),
    ["Task", "Routine", "Workout", "Meal"],
  );
  assert.deepEqual(searchLife(data, " "), []);
  assert.equal(data.tasks[0].notes, "Evening RESET");
});
