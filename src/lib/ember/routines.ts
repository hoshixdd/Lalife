import { validTaskDate, type LifeTask } from "./tasks.ts";

export type TaskRoutine = { id: string; name: string; steps: string[] };

export function cleanRoutines(value: unknown): TaskRoutine[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value
    .flatMap((row): TaskRoutine[] => {
      if (
        !row ||
        typeof row.id !== "string" ||
        !row.id ||
        row.id.length > 100 ||
        seen.has(row.id) ||
        typeof row.name !== "string" ||
        !row.name.trim() ||
        !Array.isArray(row.steps)
      )
        return [];
      const steps = row.steps
        .filter((s: unknown): s is string => typeof s === "string" && Boolean(s.trim()))
        .slice(0, 20)
        .map((s: string) => s.trim().slice(0, 200));
      if (!steps.length) return [];
      seen.add(row.id);
      return [{ id: row.id, name: row.name.trim().slice(0, 60), steps }];
    })
    .slice(0, 30);
}

export function instantiateRoutine(
  routine: TaskRoutine,
  date: string,
  id: () => string,
): LifeTask[] {
  const clean = cleanRoutines([routine])[0];
  if (!clean || !validTaskDate(date)) return [];
  return clean.steps.map((title) => {
    const key = id();
    return {
      id: key,
      series: key,
      title,
      notes: `From your ${clean.name} routine.`,
      list: "personal",
      priority: "normal",
      due: date,
      repeat: "none",
      subtasks: [],
      completedAt: null,
      routineId: clean.id,
    };
  });
}
