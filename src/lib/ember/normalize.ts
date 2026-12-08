import { cleanDayPlans } from "./life-hub";
import { cleanRoutines } from "./routines";
import { cleanTasks, cleanTaskLists, cleanFocusHistory } from "./tasks";
import { buildFresh } from "./sample";
import { DEFAULT_WEEK } from "./world";
import type { DataSlice, Experiment, ExperimentOutcome, Goal, Unit } from "./types";

const GOALS: Goal[] = ["strength", "lean", "endurance", "consistency"];
const OUTCOMES: ExperimentOutcome[] = ["readiness", "sleep", "soreness"];

function cleanExperiments(rows: Experiment[] | undefined): Experiment[] {
  if (!Array.isArray(rows)) return [];
  const out: Experiment[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const question = typeof row.question === "string" ? row.question.trim().slice(0, 140) : "";
    const start = typeof row.start === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.start) ? row.start : "";
    if (!question || !start || !OUTCOMES.includes(row.outcome)) continue;
    out.push({
      id: typeof row.id === "string" && row.id ? row.id : `exp-${out.length}`,
      question,
      outcome: row.outcome,
      start,
      days: 7,
    });
    if (out.length >= 3) break;
  }
  return out;
}

function cleanBumps(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object") return {};
  const out: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === "number" && Number.isFinite(raw) && raw > 0 && raw < 80) out[key] = raw;
  }
  return out;
}

export function withDefaults(data: Partial<DataSlice>): DataSlice {
  const units: Unit = data.profile?.units === "kg" ? "kg" : "lb";
  const goal = data.profile && GOALS.includes(data.profile.goal) ? data.profile.goal : "strength";
  const fresh = buildFresh({
    name: data.profile?.name ?? "",
    units,
    goal,
    intention: data.profile?.intention ?? "",
  });
  return {
    routines: cleanRoutines(data.routines),
    dayPlans: cleanDayPlans(data.dayPlans),
    companionName: typeof data.companionName === "string" ? data.companionName.trim().slice(0,30) : "",
    taskLists: cleanTaskLists(data.taskLists),
    focusHistory: cleanFocusHistory(data.focusHistory),
    tasks: cleanTasks(data.tasks, cleanTaskLists(data.taskLists)),
    usingSample: Boolean(data.usingSample),
    profile: {
      name: data.profile?.name ?? fresh.profile.name,
      units,
      goal,
      intention: data.profile?.intention ?? fresh.profile.intention,
    },
    targets: { ...fresh.targets, ...(data.targets ?? {}) },
    weekTargets: { ...DEFAULT_WEEK, ...(data.weekTargets ?? {}) },
    restSeconds: data.restSeconds ?? fresh.restSeconds,
    habits: data.habits ?? fresh.habits,
    habitLogs: data.habitLogs ?? [],
    exercises: data.exercises && data.exercises.length > 0 ? data.exercises : fresh.exercises,
    programId: data.programId || fresh.programId,
    workouts: data.workouts ?? [],
    meals: data.meals ?? [],
    body: data.body ?? [],
    checkins: data.checkins ?? [],
    activities: data.activities ?? [],
    gear: data.gear ?? [],
    segments: data.segments ?? fresh.segments,
    clubs: data.clubs ?? fresh.clubs,
    challenges: data.challenges ?? fresh.challenges,
    routes: data.routes ?? fresh.routes,
    races: data.races ?? [],
    block: data.block === undefined ? null : data.block,
    plans: data.plans ?? [],
    experiments: cleanExperiments(data.experiments),
    bumps: cleanBumps(data.bumps),
  };
}
