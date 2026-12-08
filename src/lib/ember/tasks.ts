export type TaskList = string;
export type CustomTaskList = { id: string; name: string };
export type FocusSession = {
  id: string;
  taskId: string;
  title: string;
  seconds: number;
  completedAt: number;
};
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
  dueTime?: string;
  durationMin?: number;
  reminderMin?: number | null;
  reminderSentFor?: string;
  order?: number;
  skipped?: boolean;
  recurrenceBase?: LifeTask;
  routineId?: string;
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

export function cleanTaskLists(value: unknown): CustomTaskList[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set(Object.keys(TASK_LISTS));
  return value
    .flatMap((row): CustomTaskList[] => {
      if (
        !row ||
        typeof row.id !== "string" ||
        !/^list[-_][a-zA-Z0-9_-]+$/.test(row.id) ||
        seen.has(row.id) ||
        typeof row.name !== "string" ||
        !row.name.trim()
      )
        return [];
      seen.add(row.id);
      return [{ id: row.id, name: row.name.trim().slice(0, 50) }];
    })
    .slice(0, 50);
}

export function cleanFocusHistory(value: unknown): FocusSession[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value
    .flatMap((row): FocusSession[] => {
      if (
        !row ||
        typeof row.id !== "string" ||
        seen.has(row.id) ||
        !Number.isFinite(row.seconds) ||
        row.seconds <= 0 ||
        row.seconds > 10800 ||
        !Number.isFinite(row.completedAt) ||
        row.completedAt <= 0
      )
        return [];
      seen.add(row.id);
      return [
        {
          id: row.id,
          taskId: typeof row.taskId === "string" ? row.taskId : "",
          title: typeof row.title === "string" ? row.title.slice(0, 200) : "Open focus",
          seconds: Math.round(row.seconds),
          completedAt: row.completedAt,
        },
      ];
    })
    .slice(-5000);
}

export function validTaskTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function cleanTasks(value: unknown, lists: CustomTaskList[] = []): LifeTask[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((row, index): LifeTask[] => {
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
    const base =
      row.recurrenceBase && typeof row.recurrenceBase === "object"
        ? cleanTasks(
            [{ ...row.recurrenceBase, id: row.id, series: row.series, recurrenceBase: undefined }],
            lists,
          )[0]
        : undefined;
    return [
      {
        id: row.id,
        title: row.title.trim().slice(0, 200),
        notes: typeof row.notes === "string" ? row.notes.slice(0, 3000) : "",
        list:
          Object.hasOwn(TASK_LISTS, row.list) || lists.some((l) => l.id === row.list)
            ? row.list
            : "personal",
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
        dueTime: due && validTaskTime(row.dueTime) ? row.dueTime : "",
        durationMin: Number.isFinite(row.durationMin)
          ? Math.max(5, Math.min(720, Math.round(row.durationMin)))
          : 30,
        reminderMin:
          due && validTaskTime(row.dueTime) && [0, 5, 15, 60].includes(row.reminderMin)
            ? row.reminderMin
            : null,
        reminderSentFor: typeof row.reminderSentFor === "string" ? row.reminderSentFor : "",
        order: Number.isFinite(row.order) ? row.order : index,
        skipped: Boolean(row.skipped && row.completedAt),
        routineId: typeof row.routineId === "string" ? row.routineId.slice(0, 100) : undefined,
        recurrenceBase: base?.repeat !== "none" ? base : undefined,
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
  const result = tasks.map((t) => (t.id === id ? { ...t, completedAt, skipped: false } : t));
  const template = task.recurrenceBase ?? task;
  if (!completedAt || template.repeat === "none" || !template.due) return result;
  // Advance from the schedule, skipping missed occurrences rather than flooding the inbox.
  let due = nextTaskDate(template.due, template.repeat);
  while (due <= today) due = nextTaskDate(due, template.repeat);
  if (
    tasks.some(
      (t) => t.series === task.series && (t.due === due || (t.id !== id && !t.completedAt)),
    )
  )
    return result;
  return [
    ...result,
    {
      ...template,
      id: nextId,
      series: task.series,
      recurrenceBase: undefined,
      due,
      completedAt: null,
      skipped: false,
      reminderSentFor: "",
      order: Math.max(0, ...tasks.map((t) => t.order ?? 0)) + 1,
      subtasks: template.subtasks.map((s) => ({ ...s, done: false })),
    },
  ];
}

export function skipLifeTask(
  tasks: LifeTask[],
  id: string,
  today: string,
  nextId: string,
): LifeTask[] {
  const task = tasks.find((t) => t.id === id);
  if (!task || task.completedAt || (task.recurrenceBase ?? task).repeat === "none") return tasks;
  return toggleLifeTask(tasks, id, today, nextId).map((t) =>
    t.id === id ? { ...t, skipped: true } : t,
  );
}

export function editTaskSeries(tasks: LifeTask[], draft: LifeTask): LifeTask[] {
  return tasks.map((task) => {
    if (task.id === draft.id) return draft;
    if (task.series !== draft.series || task.completedAt) return task;
    return {
      ...draft,
      id: task.id,
      due: task.due,
      order: task.order,
      completedAt: null,
      skipped: false,
      reminderSentFor: "",
      subtasks: draft.subtasks.map((s) => ({ ...s, done: false })),
    };
  });
}

export function reorderLifeTasks(tasks: LifeTask[], from: string, before: string): LifeTask[] {
  if (from === before || !tasks.some((t) => t.id === from) || !tasks.some((t) => t.id === before))
    return tasks;
  const sorted = [...tasks].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const moving = sorted.find((t) => t.id === from)!;
  const rest = sorted.filter((t) => t.id !== from);
  rest.splice(
    rest.findIndex((t) => t.id === before),
    0,
    moving,
  );
  return rest.map((t, order) => ({ ...t, order }));
}

export function taskReminder(task: LifeTask): { at: number; token: string } | null {
  if (!task.due || !validTaskTime(task.dueTime) || task.reminderMin == null || task.completedAt)
    return null;
  const at = new Date(`${task.due}T${task.dueTime}:00`).getTime() - task.reminderMin * 60000;
  return Number.isFinite(at)
    ? { at, token: `${task.due}T${task.dueTime}/${task.reminderMin}` }
    : null;
}

export function taskOverlaps(tasks: LifeTask[], task: LifeTask): boolean {
  if (!task.dueTime || task.completedAt) return false;
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const start = minutes(task.dueTime);
  const end = start + (task.durationMin ?? 30);
  return tasks.some(
    (other) =>
      other.id !== task.id &&
      !other.completedAt &&
      other.due === task.due &&
      other.dueTime &&
      minutes(other.dueTime) < end &&
      minutes(other.dueTime) + (other.durationMin ?? 30) > start,
  );
}

export function taskCalendarDates(anchor: string, mode: "week" | "month"): string[] {
  const date = new Date(`${anchor}T12:00:00Z`);
  if (mode === "month") date.setUTCDate(1);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return Array.from({ length: mode === "week" ? 7 : 42 }, (_, index) => {
    const cell = new Date(date);
    cell.setUTCDate(cell.getUTCDate() + index);
    return cell.toISOString().slice(0, 10);
  });
}
