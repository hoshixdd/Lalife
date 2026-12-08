import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanRoutines, instantiateRoutine } from "../src/lib/ember/routines.ts";
import { cleanTasks } from "../src/lib/ember/tasks.ts";

test("routine backup input rejects malformed rows and deduplicates identifiers", () => {
  const rows = cleanRoutines([
    null,
    {},
    { id: "bad", name: " ", steps: ["a"] },
    { id: "empty", name: "Empty", steps: [null, " "] },
    { id: "morning", name: " Morning ", steps: [" Water ", null, "Read"] },
    { id: "morning", name: "Duplicate", steps: ["x"] },
  ]);
  assert.deepEqual(rows, [{ id: "morning", name: "Morning", steps: ["Water", "Read"] }]);
});
test("routine size is bounded and steps remain independent", () => {
  const rows = cleanRoutines(
    Array.from({ length: 35 }, (_, i) => ({
      id: String(i),
      name: "n".repeat(80),
      steps: Array(25).fill("s".repeat(250)),
    })),
  );
  assert.equal(rows.length, 30);
  assert.equal(rows[0].name.length, 60);
  assert.equal(rows[0].steps.length, 20);
  assert.equal(rows[0].steps[0].length, 200);
});
test("launching a routine creates new independent tasks on the chosen date and survives backup cleaning", () => {
  let index = 0;
  const routine = { id: "r1", name: "Reset", steps: ["Water", "Read"] };
  const tasks = instantiateRoutine(routine, "2026-12-08", () => `task${++index}`);
  assert.equal(new Set(tasks.map((t) => t.id)).size, 2);
  assert.deepEqual(
    tasks.map((t) => t.series),
    tasks.map((t) => t.id),
  );
  assert.ok(
    tasks.every(
      (t) =>
        t.routineId === "r1" &&
        t.due === "2026-12-08" &&
        t.repeat === "none" &&
        t.completedAt === null,
    ),
  );
  const restored = cleanTasks(JSON.parse(JSON.stringify(tasks)));
  assert.ok(restored.every((t) => t.routineId === "r1"));
  assert.deepEqual(routine.steps, ["Water", "Read"]);
});
test("invalid routine dates cannot create unscheduled or broken tasks", () => {
  const r = { id: "r", name: "Reset", steps: ["Water"] };
  for (const date of ["", "2026-02-30", "tomorrow"])
    assert.deepEqual(
      instantiateRoutine(r, date, () => "x"),
      [],
    );
});
