import { PROGRAMS } from "./catalog";
import { dayKey, parseDay, shiftDay } from "./dates";
import type {
  BodyEntry,
  CheckIn,
  Exercise,
  Habit,
  HabitLog,
  Meal,
  Program,
  ProgramDay,
  Workout,
  WorkoutSet,
} from "./types";

export function getProgram(id: string): Program {
  return PROGRAMS.find((p) => p.id === id) ?? PROGRAMS[0]!;
}

export function habitValue(logs: HabitLog[], habitId: string, date: string): number {
  return logs.find((l) => l.habitId === habitId && l.date === date)?.value ?? 0;
}

export function habitRatio(habits: Habit[], logs: HabitLog[], date: string): number {
  if (habits.length === 0) return 0;
  const done = habits.filter((h) => habitValue(logs, h.id, date) >= h.target).length;
  return done / habits.length;
}

export function habitsDone(habits: Habit[], logs: HabitLog[], date: string): number {
  return habits.filter((h) => habitValue(logs, h.id, date) >= h.target).length;
}

export function finishedOn(workouts: Workout[], date: string): Workout[] {
  return workouts.filter((w) => w.finishedAt && w.date === date);
}

export function dayTrained(workouts: Workout[], date: string): boolean {
  return finishedOn(workouts, date).some((w) => w.sets.length > 0);
}

export function dayShowedUp(habits: Habit[], logs: HabitLog[], workouts: Workout[], date: string): boolean {
  return dayTrained(workouts, date) || habitRatio(habits, logs, date) >= 0.5;
}

export function streak(habits: Habit[], logs: HabitLog[], workouts: Workout[], today = dayKey()): number {
  let cursor = dayShowedUp(habits, logs, workouts, today) ? today : shiftDay(today, -1);
  if (!dayShowedUp(habits, logs, workouts, cursor) && cursor !== today) return 0;
  if (!dayShowedUp(habits, logs, workouts, today) && !dayShowedUp(habits, logs, workouts, shiftDay(today, -1))) {
    return 0;
  }
  let n = 0;
  while (dayShowedUp(habits, logs, workouts, cursor)) {
    n += 1;
    cursor = shiftDay(cursor, -1);
    if (n > 400) break;
  }
  return n;
}

export function scoreSet(weight: number, reps: number): number {
  if (reps <= 0) return 0;
  if (weight <= 0) return reps;
  return weight * (1 + reps / 30);
}

export function epley(weight: number, reps: number): number | null {
  if (weight <= 0 || reps < 1 || reps > 10) return null;
  return Math.round(weight * (1 + reps / 30));
}

export function bestSet(workouts: Workout[], exerciseId: string, before?: number): WorkoutSet | null {
  let best: WorkoutSet | null = null;
  let bestScore = 0;
  for (const w of workouts) {
    if (!w.finishedAt && before == null) continue;
    if (before != null && w.startedAt >= before) continue;
    for (const s of w.sets) {
      if (s.exerciseId !== exerciseId || s.warmup) continue;
      const score = scoreSet(s.weight, s.reps);
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    }
  }
  return best;
}

export function isPr(workouts: Workout[], exerciseId: string, weight: number, reps: number, ignoreSetId?: string): boolean {
  const score = scoreSet(weight, reps);
  if (score <= 0) return false;
  for (const w of workouts) {
    for (const s of w.sets) {
      if (s.id === ignoreSetId) continue;
      if (s.exerciseId !== exerciseId || s.warmup) continue;
      if (scoreSet(s.weight, s.reps) >= score) return false;
    }
  }
  return true;
}

export function volumeOf(workout: Workout): number {
  return workout.sets.reduce((sum, s) => sum + (s.warmup ? 0 : s.weight * s.reps), 0);
}

export function nextDay(workouts: Workout[], program: Program): ProgramDay {
  const last = [...workouts]
    .filter((w) => w.finishedAt && w.templateId)
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))[0];
  if (!last?.templateId) return program.days[0]!;
  const idx = program.days.findIndex((d) => d.id === last.templateId);
  if (idx < 0) return program.days[0]!;
  return program.days[(idx + 1) % program.days.length]!;
}

export function macrosFor(meals: Meal[], date: string) {
  return meals
    .filter((m) => m.date === date)
    .reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
}

export function checkinOn(checkins: CheckIn[], date: string): CheckIn | undefined {
  return checkins.find((c) => c.date === date);
}

export function readiness(c: CheckIn): number {
  const sleep = Math.min(c.sleep / 8, 1);
  const energy = c.energy / 5;
  const mood = c.mood / 5;
  const fresh = (6 - c.soreness) / 5;
  return Math.round((sleep * 0.35 + energy * 0.25 + mood * 0.15 + fresh * 0.25) * 100);
}

export function weekStart(key: string): string {
  const d = parseDay(key);
  const day = d.getDay();
  const diff = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diff);
  return dayKey(d);
}

export function weeklyVolume(workouts: Workout[], today = dayKey(), weeks = 8): { week: string; volume: number; sessions: number }[] {
  const start = shiftDay(weekStart(today), -(weeks - 1) * 7);
  const buckets: { week: string; volume: number; sessions: number }[] = [];
  for (let i = 0; i < weeks; i++) {
    buckets.push({ week: shiftDay(start, i * 7), volume: 0, sessions: 0 });
  }
  for (const w of workouts) {
    if (!w.finishedAt) continue;
    const ws = weekStart(w.date);
    const bucket = buckets.find((b) => b.week === ws);
    if (!bucket) continue;
    bucket.volume += volumeOf(w);
    if (w.sets.length > 0) bucket.sessions += 1;
  }
  return buckets;
}

export type PrRow = {
  exercise: Exercise;
  set: WorkoutSet;
  when: string;
  e1rm: number | null;
};

export function prBoard(workouts: Workout[], exercises: Exercise[]): PrRow[] {
  const rows: PrRow[] = [];
  for (const exercise of exercises) {
    let best: WorkoutSet | null = null;
    let when = "";
    let bestScore = 0;
    for (const w of workouts) {
      if (!w.finishedAt) continue;
      for (const s of w.sets) {
        if (s.exerciseId !== exercise.id) continue;
        const score = scoreSet(s.weight, s.reps);
        if (score > bestScore) {
          bestScore = score;
          best = s;
          when = w.date;
        }
      }
    }
    if (best) rows.push({ exercise, set: best, when, e1rm: epley(best.weight, best.reps) });
  }
  const featured = ["squat", "bench", "deadlift", "ohp", "row", "pullup", "rdl", "hipthrust"];
  rows.sort((a, b) => {
    const ai = featured.indexOf(a.exercise.id);
    const bi = featured.indexOf(b.exercise.id);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    return b.when.localeCompare(a.when);
  });
  return rows.slice(0, 8);
}

export function latestPr(workouts: Workout[], exercises: Exercise[]): PrRow | null {
  let found: PrRow | null = null;
  let foundAt = -1;
  for (const exercise of exercises) {
    const sets: { set: WorkoutSet; when: string; at: number }[] = [];
    for (const w of workouts) {
      if (!w.finishedAt) continue;
      for (const s of w.sets) {
        if (s.exerciseId === exercise.id) sets.push({ set: s, when: w.date, at: w.finishedAt });
      }
    }
    sets.sort((a, b) => a.at - b.at);
    let best = 0;
    for (const item of sets) {
      const score = scoreSet(item.set.weight, item.set.reps);
      if (score > best) {
        const improved = best > 0;
        best = score;
        if (improved && item.at >= foundAt) {
          foundAt = item.at;
          found = {
            exercise,
            set: item.set,
            when: item.when,
            e1rm: epley(item.set.weight, item.set.reps),
          };
        }
      }
    }
  }
  return found;
}

export function weightSeries(body: BodyEntry[]): { date: string; weight: number }[] {
  return body
    .filter((b): b is BodyEntry & { weight: number } => b.weight != null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((b) => ({ date: b.date, weight: b.weight }));
}

export function heatmap(today = dayKey(), weeks = 12): string[] {
  const start = parseDay(weekStart(today));
  start.setDate(start.getDate() - (weeks - 1) * 7);
  const days: string[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(dayKey(d));
  }
  return days;
}

export function lastDays(today = dayKey(), n = 7): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) days.push(shiftDay(today, -i));
  return days;
}

export function activeWorkout(workouts: Workout[]): Workout | undefined {
  return workouts.find((w) => !w.finishedAt);
}

export function exerciseById(exercises: Exercise[], id: string): Exercise | undefined {
  return exercises.find((e) => e.id === id);
}

export function weekStats(
  workouts: Workout[],
  habits: Habit[],
  logs: HabitLog[],
  checkins: CheckIn[],
  today = dayKey(),
) {
  const start = weekStart(today);
  const days: string[] = [];
  for (let i = 0; i < 7; i++) days.push(shiftDay(start, i));
  const past = days.filter((d) => d <= today);
  const sessions = workouts.filter((w) => w.finishedAt && w.date >= start && w.date <= today && w.sets.length > 0);
  const volume = sessions.reduce((sum, w) => sum + volumeOf(w), 0);
  const ratios = past.map((d) => habitRatio(habits, logs, d));
  const habitPct = ratios.length ? Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100) : 0;
  const sleeps = checkins.filter((c) => c.date >= start && c.date <= today).map((c) => c.sleep);
  const avgSleep = sleeps.length ? sleeps.reduce((a, b) => a + b, 0) / sleeps.length : null;
  return { sessions: sessions.length, volume, habitPct, avgSleep };
}

export function dayLine(opts: {
  trained: boolean;
  habitRatio: number;
  hour: number;
  hasCheckin: boolean;
  nextName: string;
}): string {
  if (opts.trained && opts.habitRatio >= 1) return "Training is done and the list is clear.";
  if (opts.trained) return "You trained. The rest is ordinary care.";
  if (opts.hour >= 20) return "The day can still count without a workout.";
  if (!opts.hasCheckin && opts.hour < 11) return "Ten seconds to check in, then the day.";
  return `${opts.nextName} is there when you are.`;
}
