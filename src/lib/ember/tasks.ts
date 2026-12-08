export type TaskList = "personal" | "work" | "shopping" | "errands";
export type TaskRepeat = "none" | "daily" | "weekdays" | "weekly" | "monthly";
export type LifeTask = {
  id: string;
  title: string;
  notes: string;
  list: TaskList;
  priority: "normal" | "high";
  due: string;
  repeat: TaskRepeat;
  subtasks: { id: string; title: string; done: boolean }[];
  completedAt: number | null;
  series: string;
};

export const TASK_LISTS: Record<TaskList, string> = {
  personal: "Personal",
  work: "Work",
  shopping: "Shopping",
  errands: "Errands",
};
export const TASK_REPEATS: Record<TaskRepeat, string> = {
  none: "Does not repeat",
  daily: "Every day",
  weekdays: "Every weekday",
  weekly: "Every week",
  monthly: "Every month",
};

export function validTaskDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

export function nextTaskDate(due: string, repeat: TaskRepeat): string {
  const date = new Date(`${due}T12:00:00Z`);
  if (repeat === "monthly") {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + 1);
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, last));
  } else {
    date.setUTCDate(date.getUTCDate() + (repeat === "weekly" ? 7 : 1));
    if (repeat === "weekdays")
      while (date.getUTCDay() === 0 || date.getUTCDay() === 6)
        date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}

export function cleanTasks(value: unknown): LifeTask[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((row): LifeTask[] => {
    if (
      !row ||
      typeof row !== "object" ||
      typeof row.id !== "string" ||
      !row.id ||
      seen.has(row.id) ||
      typeof row.title !== "string" ||
      !row.title.trim()
    )
      return [];
    seen.add(row.id);
    const due = validTaskDate(row.due) ? row.due : "";
    return [
      {
        id: row.id,
        title: row.title.trim().slice(0, 200),
        notes: typeof row.notes === "string" ? row.notes.slice(0, 3000) : "",
        list: Object.hasOwn(TASK_LISTS, row.list) ? row.list : "personal",
        priority: row.priority === "high" ? "high" : "normal",
        due,
        repeat: due && Object.hasOwn(TASK_REPEATS, row.repeat) ? row.repeat : "none",
        subtasks: Array.isArray(row.subtasks)
          ? row.subtasks
              .filter(
                (s: LifeTask["subtasks"][number]) =>
                  s && typeof s.id === "string" && typeof s.title === "string" && s.title.trim(),
              )
              .slice(0, 50)
              .map((s: LifeTask["subtasks"][number]) => ({
                id: s.id,
                title: s.title.trim().slice(0, 200),
                done: Boolean(s.done),
              }))
          : [],
        completedAt:
          typeof row.completedAt === "number" &&
          Number.isFinite(row.completedAt) &&
          row.completedAt > 0
            ? row.completedAt
            : null,
        series: typeof row.series === "string" && row.series ? row.series : row.id,
      },
    ];
  });
}

export function toggleLifeTask(
  tasks: LifeTask[],
  id: string,
  today: string,
  nextId: string,
): LifeTask[] {
  const task = tasks.find((t) => t.id === id);
  if (!task) return tasks;
  const completedAt = task.completedAt ? null : Date.now();
  const result = tasks.map((t) => (t.id === id ? { ...t, completedAt } : t));
  if (!completedAt || task.repeat === "none" || !task.due) return result;
  // Advance from the schedule, skipping missed occurrences rather than flooding the inbox.
  let due = nextTaskDate(task.due, task.repeat);
  while (due <= today) due = nextTaskDate(due, task.repeat);
  if (
    tasks.some(
      (t) => t.series === task.series && (t.due === due || (t.id !== id && !t.completedAt)),
    )
  )
    return result;
  return [
    ...result,
    {
      ...task,
      id: nextId,
      due,
      completedAt: null,
      subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
    },
  ];
}
