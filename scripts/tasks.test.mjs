import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTasks, nextTaskDate, toggleLifeTask } from "../src/lib/ember/tasks.ts";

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
