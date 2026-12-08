import { validTaskDate, validTaskTime, type LifeTask } from "./tasks.ts";
import type { DataSlice, Tab } from "./types.ts";

export type DayPlan = { date: string; picks: string[] };
export type TimeSlot = { time: string; minutes: number };

/** Fill empty priority slots; never pull a future task forward or replace a choice. */
export function suggestPriorities(tasks: LifeTask[], date: string, picks: string[]) {
  if (!validTaskDate(date)) return [];
  const kept = [...new Set(picks)]
    .filter((id) => tasks.some((t) => t.id === id && (!t.completedAt || t.due === date)))
    .slice(0, 3);
  const candidates = tasks
    .filter(
      (t) => !t.completedAt && !t.skipped && !kept.includes(t.id) && (!t.due || t.due <= date),
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.due)) - Number(Boolean(a.due)) ||
        (a.due || "9999").localeCompare(b.due || "9999") ||
        Number(b.priority === "high") - Number(a.priority === "high") ||
        (a.order ?? 0) - (b.order ?? 0) ||
        a.id.localeCompare(b.id),
    );
  return [...kept, ...candidates.slice(0, 3 - kept.length).map((t) => t.id)];
}

const clockMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const clockString = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** A draft only: keep timed blocks, fit blank times around them, or return no changes. */
export function findPlanSpace(
  tasks: LifeTask[],
  date: string,
  picks: string[],
  slots: Record<string, TimeSlot>,
  window: { start: string; end: string; gap: number },
): { slots: Record<string, TimeSlot>; added: string[] } | { error: string } {
  const draft = planTasks(tasks, date, picks, slots);
  if (draft.error) return { error: draft.error };
  if (
    !validTaskTime(window.start) ||
    !validTaskTime(window.end) ||
    clockMinutes(window.start) >= clockMinutes(window.end) ||
    ![0, 5, 10, 15].includes(window.gap)
  )
    return { error: "Choose a start before the end and a break of 0, 5, 10, or 15 minutes." };
  const selected = draft.tasks!.filter((t) => picks.includes(t.id) && !t.completedAt);
  if (!selected.length) return { error: "Choose an unfinished priority first." };
  const untimed = selected.filter((t) => !t.dueTime);
  if (!untimed.length) return { slots: { ...slots }, added: [] };
  const occupied = draft
    .tasks!.filter((t) => t.due === date && !t.skipped && t.dueTime && validTaskTime(t.dueTime))
    .map((t) => ({
      start: clockMinutes(t.dueTime!),
      end: clockMinutes(t.dueTime!) + (t.durationMin ?? 30),
    }));
  const start = clockMinutes(window.start),
    end = clockMinutes(window.end);
  // At most three tasks: try each ordering so a short task cannot strand a longer one.
  function fit(
    remaining: LifeTask[],
    blocks: typeof occupied,
    result: Record<string, TimeSlot>,
  ): Record<string, TimeSlot> | null {
    if (!remaining.length) return result;
    for (const task of remaining) {
      const minutes = task.durationMin ?? 30;
      let at = start;
      for (const block of [...blocks].sort((a, b) => a.start - b.start)) {
        if (block.end + window.gap <= at) continue;
        if (at + minutes + window.gap <= block.start) break;
        at = Math.max(at, block.end + window.gap);
      }
      if (at + minutes > end) continue;
      const answer = fit(
        remaining.filter((t) => t.id !== task.id),
        [...blocks, { start: at, end: at + minutes }],
        { ...result, [task.id]: { time: clockString(at), minutes } },
      );
      if (answer) return answer;
    }
    return null;
  }
  const result = fit(untimed, occupied, { ...slots });
  return result
    ? { slots: result, added: untimed.map((t) => t.id) }
    : {
        error:
          "Couldn’t fit every priority. Widen the window, shorten a task, or reduce the break. Your times haven’t changed.",
      };
}

export function cleanDayPlans(value: unknown): DayPlan[] {
  if (!Array.isArray(value)) return [];
  const rows = new Map<string, DayPlan>();
  for (const row of value) {
    if (!row || !validTaskDate(row.date) || !Array.isArray(row.picks)) continue;
    const picks = [
      ...new Set(
        row.picks.filter(
          (id: unknown): id is string => typeof id === "string" && Boolean(id) && id.length < 200,
        ),
      ),
    ].slice(0, 3) as string[];
    rows.set(row.date, { date: row.date, picks });
  }
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-366);
}

export function planTasks(
  tasks: LifeTask[],
  date: string,
  picks: string[],
  slots: Record<string, TimeSlot>,
) {
  if (!validTaskDate(date) || picks.length > 3 || new Set(picks).size !== picks.length)
    return { error: "Choose up to three different tasks." };
  if (picks.some((id) => !tasks.some((t) => t.id === id && (!t.completedAt || t.due === date))))
    return { error: "A task changed. Choose your tasks again." };
  for (const id of picks) {
    const slot = slots[id];
    if (!slot) continue;
    if (
      (slot.time && !validTaskTime(slot.time)) ||
      !Number.isFinite(slot.minutes) ||
      slot.minutes < 5 ||
      slot.minutes > 720
    )
      return { error: "Use a valid time and a duration between 5 and 720 minutes." };
    if (
      slot.time &&
      Number(slot.time.slice(0, 2)) * 60 + Number(slot.time.slice(3)) + slot.minutes > 1440
    )
      return {
        error: "A time block extends past midnight. Choose an earlier time or shorter duration.",
      };
  }
  return {
    tasks: tasks.map((task) => {
      if (!picks.includes(task.id) || task.completedAt) return task;
      const slot = slots[task.id];
      return {
        ...task,
        due: date,
        dueTime: slot ? slot.time : task.dueTime,
        durationMin: slot ? Math.round(slot.minutes) : task.durationMin,
        reminderSentFor: "",
        recurrenceBase:
          task.recurrenceBase ??
          (task.repeat !== "none" ? { ...task, recurrenceBase: undefined } : undefined),
      };
    }),
    plan: { date, picks: [...picks] },
  };
}

function localDay(timestamp: number) {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function daysEnding(end: string): string[] {
  if (!validTaskDate(end)) return [];
  const d = new Date(`${end}T12:00:00Z`);
  return Array.from({ length: 7 }, (_, i) =>
    new Date(d.getTime() - (6 - i) * 86400000).toISOString().slice(0, 10),
  );
}

export function weeklyRecap(
  data: Pick<DataSlice, "tasks" | "focusHistory" | "habitLogs" | "habits">,
  end: string,
) {
  const days = daysEnding(end);
  const rows = days.map((date) => {
    const tasks = data.tasks.filter(
      (t) => t.completedAt && !t.skipped && localDay(t.completedAt) === date,
    ).length;
    const focus = data.focusHistory
      .filter((f) => localDay(f.completedAt) === date)
      .reduce((n, f) => n + f.seconds, 0);
    const habits = new Set(
      data.habitLogs
        .filter(
          (l) =>
            l.date === date && data.habits.some((h) => h.id === l.habitId && l.value >= h.target),
        )
        .map((l) => l.habitId),
    ).size;
    return { date, tasks, habits, focus };
  });
  return {
    days: rows,
    tasks: rows.reduce((n, r) => n + r.tasks, 0),
    habits: rows.reduce((n, r) => n + r.habits, 0),
    minutes: Math.floor(rows.reduce((n, r) => n + r.focus, 0) / 60),
    activeDays: rows.filter((r) => r.tasks || r.habits || r.focus).length,
  };
}

export const ROOM_LEVELS = [
  { points: 0, name: "A place to begin", detail: "A soft cushion and a little room for you." },
  { points: 3, name: "A cozy corner", detail: "A little greenery makes it home." },
  { points: 10, name: "A little library", detail: "Your corner has room for new stories." },
  { points: 25, name: "Starlit evenings", detail: "A little light for the quieter moments." },
  { points: 50, name: "At home", detail: "Small steps have made this space your own." },
];
export function companionProgress(
  data: Pick<DataSlice, "tasks" | "focusHistory" | "habits" | "habitLogs" | "usingSample">,
) {
  const habitDays = new Set(
    data.usingSample
      ? []
      : data.habitLogs
          .filter((l) => data.habits.some((h) => h.id === l.habitId && l.value >= h.target))
          .map((l) => l.date),
  );
  const points =
    data.tasks.filter((t) => t.completedAt && !t.skipped).length +
    data.focusHistory.length +
    habitDays.size;
  const level = ROOM_LEVELS.filter((r) => points >= r.points).length - 1;
  return { points, level, current: ROOM_LEVELS[level], next: ROOM_LEVELS[level + 1] };
}

export type SearchHit = {
  id: string;
  kind: "Task" | "Routine" | "Workout" | "Meal";
  title: string;
  detail: string;
  tab: Tab;
  date?: string;
};
export function searchLife(
  data: Pick<DataSlice, "tasks" | "routines" | "workouts" | "meals">,
  query: string,
): SearchHit[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [];
  const matches = (text: string) => text.toLocaleLowerCase().includes(needle);
  return [
    ...data.tasks
      .filter((t) => matches(`${t.title} ${t.notes} ${t.subtasks.map((s) => s.title).join(" ")}`))
      .map((t): SearchHit => ({
        id: t.id,
        kind: "Task",
        title: t.title,
        detail: `${t.completedAt ? (t.skipped ? "Skipped" : "Completed") : "Open"} · ${t.due || "Anytime"}`,
        tab: "tasks",
      })),
    ...data.routines
      .filter((r) => matches(`${r.name} ${r.steps.join(" ")}`))
      .map((r): SearchHit => ({
        id: r.id,
        kind: "Routine",
        title: r.name,
        detail: `${r.steps.length} steps`,
        tab: "tasks",
      })),
    ...data.workouts
      .filter((w) => matches(`${w.name} ${w.notes} ${w.date}`))
      .map((w): SearchHit => ({
        id: w.id,
        kind: "Workout",
        title: w.name,
        detail: `${w.date} · ${w.finishedAt ? "Finished" : "Open session"}`,
        tab: "train",
      })),
    ...data.meals
      .filter((m) => matches(`${m.name} ${m.date} ${m.slot}`))
      .map((m): SearchHit => ({
        id: m.id,
        kind: "Meal",
        title: m.name,
        detail: `${m.date} · ${m.kcal} kcal`,
        tab: "fuel",
        date: m.date,
      })),
  ].slice(0, 60);
}
