import { shiftDay, trimNum } from "./dates";
import type { LabInput, LabReport } from "./lab";
import { readiness } from "./metrics";
import type { Activity, CheckIn, Experiment, ExperimentOutcome } from "./types";
import { loadOfActivity, loadOfWorkout } from "./world";

export type ModelId = "acwr" | "monotony" | "form" | "sleep" | "soreness" | "ramp";
export type SceneId = "logged" | "undo" | "drop" | "long" | "sharp";
export type Side = -1 | 0 | 1;

export type Vote = {
  id: ModelId;
  name: string;
  detail: string;
  side: Side;
};

export type Call = {
  word: "Ease" | "Hold" | "Push" | "Silent";
  line: string;
  votes: Vote[];
  sum: number;
};

export type Coal = {
  id: string;
  label: string;
  days: number | null;
  hint: string;
};

export type TrialRead = {
  base: number | null;
  during: number | null;
  baseN: number;
  duringN: number;
  day: number;
  closed: boolean;
  line: string;
};

export const ALL_ON: Record<ModelId, boolean> = {
  acwr: true,
  monotony: true,
  form: true,
  sleep: true,
  soreness: true,
  ramp: true,
};

export const SCENES: { id: SceneId; label: string }[] = [
  { id: "logged", label: "As logged" },
  { id: "undo", label: "Undo last" },
  { id: "drop", label: "Drop spike" },
  { id: "long", label: "Add long" },
  { id: "sharp", label: "Add sharp" },
];

export const TRIAL_PRESETS: { question: string; outcome: ExperimentOutcome }[] = [
  { question: "If I protect sleep, does soreness fall?", outcome: "soreness" },
  { question: "If I protect sleep, does readiness rise?", outcome: "readiness" },
  { question: "What happens to sleep if the week stays like this?", outcome: "sleep" },
];

const SIDE_WORD: Record<Side, string> = { [-1]: "ease", 0: "quiet", 1: "push" };

function daysBetween(from: string, to: string): number {
  const a = from.split("-").map(Number);
  const b = to.split("-").map(Number);
  return Math.round(
    (Date.UTC(b[0] || 1970, (b[1] || 1) - 1, b[2] || 1) - Date.UTC(a[0] || 1970, (a[1] || 1) - 1, a[2] || 1)) / 86400000,
  );
}

export function latestSoreness(checkins: CheckIn[], today: string): number | null {
  const row = checkins.filter((c) => c.date <= today).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  return row ? row.soreness : null;
}

function vote(id: ModelId, name: string, side: Side, detail: string): Vote {
  return { id, name, detail, side };
}

export function argue(lab: LabReport, soreness: number | null, on: Record<ModelId, boolean>): Call {
  const votes: Vote[] = [];

  if (lab.acwr == null) {
    votes.push(vote("acwr", "ACWR", 0, "No chronic load yet, so this model has nothing to divide. It stays quiet."));
  } else if (lab.acwr >= 1.3) {
    votes.push(vote("acwr", "ACWR", -1, `${lab.acwr.toFixed(2)} is at or above 1.3, the top of the popularized band. This model votes ease.`));
  } else if (lab.acwr <= 0.8) {
    votes.push(
      vote(
        "acwr",
        "ACWR",
        1,
        `${lab.acwr.toFixed(2)} is at or under 0.8. Against that band the week was light, so this model votes push. A taper would ignore it.`,
      ),
    );
  } else {
    votes.push(vote("acwr", "ACWR", 0, `${lab.acwr.toFixed(2)} sits inside 0.8–1.3, so this model stays quiet.`));
  }

  if (lab.monotony == null) {
    votes.push(vote("monotony", "Monotony", 0, "Not enough spread to define Foster’s monotony. It stays quiet."));
  } else if (lab.monotony >= 2) {
    votes.push(
      vote(
        "monotony",
        "Monotony",
        -1,
        `${lab.monotony.toFixed(2)} is at or above 2. Identical days are what strain punishes, so this model votes ease.`,
      ),
    );
  } else {
    votes.push(vote("monotony", "Monotony", 0, `${lab.monotony.toFixed(2)}. It votes ease only at 2 or above.`));
  }

  if (lab.form <= -40) {
    votes.push(vote("form", "Form", -1, `Form is ${lab.form}. Fitness minus fatigue is at or under −40, so this Banister sketch votes ease.`));
  } else if (lab.form >= 40) {
    votes.push(vote("form", "Form", 1, `Form is ${lab.form}. At or above +40 the sketch thinks fatigue has faded. It votes push.`));
  } else {
    votes.push(vote("form", "Form", 0, `Form is ${lab.form}. The line used here is ±40, so this model stays quiet.`));
  }

  if (lab.sleepDebt == null) {
    votes.push(vote("sleep", "Sleep", 0, "No check-ins this week, so sleep debt cannot vote."));
  } else if (lab.sleepDebt >= 3) {
    votes.push(
      vote(
        "sleep",
        "Sleep",
        -1,
        `${trimNum(lab.sleepDebt)}h short of 8h across the week’s check-ins. Three hours or more votes ease.`,
      ),
    );
  } else {
    votes.push(vote("sleep", "Sleep", 0, `Debt versus 8h is ${trimNum(lab.sleepDebt)}h. It votes ease only at 3h or more.`));
  }

  if (soreness == null) {
    votes.push(vote("soreness", "Soreness", 0, "No check-in on the books, so soreness stays quiet."));
  } else if (soreness >= 4) {
    votes.push(vote("soreness", "Soreness", -1, `Latest soreness is ${soreness} of 5. Four or five votes ease.`));
  } else {
    votes.push(vote("soreness", "Soreness", 0, `Latest soreness is ${soreness} of 5. It votes ease only at 4 or 5.`));
  }

  if (lab.ramp == null) {
    votes.push(vote("ramp", "Ramp", 0, "The week before is too small to compare, so ramp stays quiet."));
  } else if (lab.ramp >= 0.15) {
    votes.push(
      vote("ramp", "Ramp", -1, `The last 7 days are ${Math.round(lab.ramp * 100)}% above the 7 before. Up 15% or more votes ease.`),
    );
  } else if (lab.ramp <= -0.2) {
    votes.push(
      vote("ramp", "Ramp", 1, `The last 7 days are ${Math.round(lab.ramp * 100)}% under the 7 before. Down 20% or more votes push.`),
    );
  } else {
    votes.push(vote("ramp", "Ramp", 0, `Ramp is ${Math.round(lab.ramp * 100)}%. The lines are +15% and −20%. This one stays quiet.`));
  }

  const live = votes.filter((v) => on[v.id]);
  const sum = live.reduce((total, v) => total + v.side, 0);
  const word: Call["word"] = live.length === 0 ? "Silent" : sum <= -1 ? "Ease" : sum >= 1 ? "Push" : "Hold";
  const speaking = live.filter((v) => v.side !== 0);
  let line: string;
  if (word === "Silent") {
    line = "Every model is muted. The log is still there. It just isn’t allowed to vote.";
  } else if (speaking.length === 0) {
    line = "Nothing still switched on crossed its line. Hold the day you already wrote down.";
  } else {
    const names = speaking.map((v) => `${v.name} votes ${SIDE_WORD[v.side]}`).join(", ");
    if (word === "Hold") line = `${names}. They cancel, so the call is to hold. Do the day you already planned.`;
    else if (word === "Ease") line = `${names}. The side with the votes says ease off a hard day. Mute any model you don’t believe.`;
    else line = `${names}. The side with the votes says the week can take a step. Mute any model you don’t believe.`;
  }
  return { word, line, votes, sum };
}

function dayLoads(input: LabInput): Map<string, number> {
  const map = new Map<string, number>();
  const add = (date: string, n: number) => map.set(date, (map.get(date) ?? 0) + n);
  for (const activity of input.activities) add(activity.date, loadOfActivity(activity));
  for (const workout of input.workouts) if (workout.finishedAt) add(workout.date, loadOfWorkout(workout));
  return map;
}

function stripDate(input: LabInput, date: string): LabInput {
  return {
    ...input,
    activities: input.activities.filter((activity) => activity.date !== date),
    workouts: input.workouts.map((workout) =>
      workout.date === date ? { ...workout, finishedAt: null, sets: [] } : workout,
    ),
  };
}

function fiction(input: LabInput, name: string, distanceM: number, movingSec: number, feel: number, avgHr: number): Activity {
  return {
    id: `if-${name}`,
    date: input.today,
    sport: "run",
    name,
    distanceM,
    movingSec,
    elevM: 40,
    avgHr,
    maxHr: avgHr + 12,
    feel,
    notes: "",
    route: [],
    splits: [],
    gearId: null,
    kudos: 0,
    praised: false,
  };
}

export function sceneInput(input: LabInput, scene: SceneId): LabInput {
  if (scene === "logged") return input;
  const loads = dayLoads(input);
  if (scene === "undo") {
    const date = [...loads.entries()]
      .filter(([day, load]) => day <= input.today && load > 0)
      .map(([day]) => day)
      .sort()
      .at(-1);
    return date ? stripDate(input, date) : input;
  }
  if (scene === "drop") {
    let date = "";
    let best = 0;
    for (let i = 0; i < 7; i++) {
      const day = shiftDay(input.today, -i);
      const load = loads.get(day) ?? 0;
      if (load > best) {
        best = load;
        date = day;
      }
    }
    return date ? stripDate(input, date) : input;
  }
  if (scene === "long") {
    return { ...input, activities: [...input.activities, fiction(input, "What-if long run", 18000, 96 * 60, 3, 146)] };
  }
  return { ...input, activities: [...input.activities, fiction(input, "What-if sharp 5K", 5000, 24 * 60, 5, 174)] };
}

function close(a: number | null, b: number | null): boolean {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return Math.abs(a - b) < 0.005;
}

export function sceneLine(base: LabReport, next: LabReport, scene: SceneId): string {
  if (scene === "logged") return "This is the week in the log. The other buttons are fiction laid on top of it. They do not save.";
  if (close(base.acwr, next.acwr) && base.form === next.form && base.acute === next.acute) {
    return "Nothing moved. That day was already empty, or the week absorbed it.";
  }
  const acwr =
    base.acwr != null && next.acwr != null
      ? `ACWR ${base.acwr.toFixed(2)} → ${next.acwr.toFixed(2)}`
      : next.acwr != null
        ? `ACWR becomes ${next.acwr.toFixed(2)}`
        : "ACWR stays undefined";
  const strain =
    base.strain != null && next.strain != null ? ` Strain ${base.strain} → ${next.strain}.` : "";
  return `${acwr}. Form ${base.form} → ${next.form}.${strain} Fiction. It is not written into the log.`;
}

function hintFor(days: number | null): string {
  if (days == null) return "Nothing logged";
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days quiet`;
}

export function coals(input: LabInput): { rows: Coal[]; line: string } {
  const patternOf = new Map(input.exercises.map((exercise) => [exercise.id, exercise.pattern]));
  const last = new Map<string, string>();
  const touch = (id: string, date: string) => {
    if (date > input.today) return;
    const prev = last.get(id);
    if (!prev || date > prev) last.set(id, date);
  };
  for (const workout of input.workouts) {
    if (!workout.finishedAt) continue;
    const seen = new Set<string>();
    for (const set of workout.sets) {
      const pattern = patternOf.get(set.exerciseId);
      if (pattern && !seen.has(pattern)) {
        seen.add(pattern);
        touch(pattern, workout.date);
      }
    }
  }
  for (const activity of input.activities) {
    if (activity.sport === "run" || activity.sport === "ride") touch(activity.sport, activity.date);
  }
  const specs = [
    ["push", "Push"],
    ["pull", "Pull"],
    ["legs", "Legs"],
    ["run", "Run"],
    ["ride", "Ride"],
  ] as const;
  const rows: Coal[] = specs.map(([id, label]) => {
    const date = last.get(id);
    const days = date ? daysBetween(date, input.today) : null;
    return { id, label, days, hint: hintFor(days) };
  });
  const known = rows.filter((row) => row.days != null);
  if (known.length === 0) return { rows, line: "Nothing has been logged, so nothing is warm." };
  const warm = known.reduce((a, b) => ((a.days ?? 99) <= (b.days ?? 99) ? a : b));
  const cold = known.reduce((a, b) => ((a.days ?? -1) >= (b.days ?? -1) ? a : b));
  const line =
    warm.id === cold.id
      ? `${warm.label} is the only thing on the books (${warm.hint.toLowerCase()}).`
      : `${warm.label} is the warm one (${warm.hint.toLowerCase()}). ${cold.label} is the quiet one (${cold.hint.toLowerCase()}). Specific work beats another random hard day.`;
  return { rows, line };
}

function meanOf(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((sum, n) => sum + n, 0) / xs.length;
}

function outcomeValue(checkin: CheckIn, outcome: ExperimentOutcome): number {
  if (outcome === "sleep") return checkin.sleep;
  if (outcome === "soreness") return checkin.soreness;
  return readiness(checkin);
}

const OUTCOME_LABEL: Record<ExperimentOutcome, string> = {
  readiness: "Readiness",
  sleep: "Sleep",
  soreness: "Soreness",
};

export function readTrial(exp: Experiment, checkins: CheckIn[], today: string): TrialRead {
  const end = shiftDay(exp.start, exp.days - 1);
  const day = Math.max(0, daysBetween(exp.start, today) + 1);
  const closed = today > end;
  const window = (from: string, to: string) =>
    checkins.filter((checkin) => checkin.date >= from && checkin.date <= to).map((checkin) => outcomeValue(checkin, exp.outcome));
  const baseRows = window(shiftDay(exp.start, -7), shiftDay(exp.start, -1));
  const duringRows = window(exp.start, today < end ? today : end);
  const base = meanOf(baseRows);
  const during = meanOf(duringRows);
  const label = OUTCOME_LABEL[exp.outcome];
  let line: string;
  if (today < exp.start) {
    line = "It hasn’t started.";
  } else if (base == null || during == null) {
    line = `Day ${Math.min(day, exp.days)} of ${exp.days}. Need check-ins in both the week before and the trial before a difference exists.`;
  } else {
    const delta = during - base;
    const dir = Math.abs(delta) < 0.15 ? "They are almost the same" : delta < 0 ? "The trial window is lower" : "The trial window is higher";
    line = `${label} was ${trimNum(base)} in the week before (n=${baseRows.length}) and ${trimNum(during)} since the start (n=${duringRows.length}). ${dir}. Day ${Math.min(day, exp.days)} of ${exp.days}. A direction, not a verdict.`;
  }
  return { base, during, baseN: baseRows.length, duringN: duringRows.length, day, closed, line };
}
