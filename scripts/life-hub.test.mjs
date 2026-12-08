import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanDayPlans,
  planTasks,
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
