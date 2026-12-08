import { DEFAULT_HABITS, EXERCISES, TARGETS_BY_GOAL } from "./catalog";
import { isLocalClock } from "./clock";
import { dayKey, shiftDay } from "./dates";
import type {
  Activity,
  Block,
  BodyEntry,
  CheckIn,
  DataSlice,
  Experiment,
  Gear,
  Goal,
  HabitLog,
  Meal,
  PlanItem,
  Profile,
  Race,
  Sport,
  Unit,
  Workout,
} from "./types";
import {
  buildSplits,
  DEFAULT_WEEK,
  nearbyRoutes,
  routeFromSeed,
  STARTER_CLUBS,
  STARTER_SEGMENTS,
  starterChallenges,
} from "./world";

type SetIn = [string, number, number];

function atDaysAgo(today: Date, daysAgo: number, hour: number, minute: number): Date {
  if (!isLocalClock()) {
    return new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - daysAgo, hour, minute, 0, 0),
    );
  }
  const d = new Date(today);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function makeWorkout(today: Date, daysAgo: number, templateId: string, name: string, sets: SetIn[], notes = ""): Workout {
  const start = atDaysAgo(today, daysAgo, 17, 20).getTime();
  const ids: string[] = [];
  for (const s of sets) if (!ids.includes(s[0])) ids.push(s[0]);
  return {
    id: `sample-w-${daysAgo}`,
    date: dayKey(atDaysAgo(today, daysAgo, 12, 0)),
    templateId,
    name,
    startedAt: start,
    finishedAt: start + 62 * 60 * 1000,
    notes,
    exerciseIds: ids,
    sets: sets.map((s, i) => ({
      id: `sample-s-${daysAgo}-${i}`,
      exerciseId: s[0],
      weight: s[1],
      reps: s[2],
    })),
  };
}

function mealsFor(date: string, which: "full" | "partial"): Meal[] {
  const full: Omit<Meal, "id" | "date">[] = [
    { name: "Greek yogurt bowl", slot: "breakfast", protein: 35, carbs: 42, fat: 8, kcal: 380 },
    { name: "Chicken, rice, greens", slot: "lunch", protein: 48, carbs: 62, fat: 12, kcal: 548 },
    { name: "Protein shake", slot: "snack", protein: 30, carbs: 8, fat: 3, kcal: 180 },
    { name: "Salmon and potatoes", slot: "dinner", protein: 42, carbs: 40, fat: 22, kcal: 526 },
  ];
  const list = which === "partial" ? full.slice(0, 2) : full;
  return list.map((m, i) => ({ ...m, id: `sample-m-${date}-${i}`, date }));
}

type ActSpec = {
  ago: number;
  sport: Sport;
  name: string;
  distanceM: number;
  movingSec: number;
  elevM: number;
  hr: number;
  maxHr: number;
  feel: number;
  gearId: string;
  notes?: string;
  kudos: number;
};

const ACTS: ActSpec[] = [
  { ago: 20, sport: "run", name: "Fog on the river path", distanceM: 8200, movingSec: 44 * 60 + 10, elevM: 48, hr: 141, maxHr: 158, feel: 2, gearId: "gear-daily", kudos: 6 },
  { ago: 18, sport: "run", name: "Easy before work", distanceM: 6100, movingSec: 34 * 60, elevM: 22, hr: 138, maxHr: 151, feel: 2, gearId: "gear-daily", kudos: 3 },
  { ago: 17, sport: "ride", name: "West hills, kept easy", distanceM: 32400, movingSec: 78 * 60, elevM: 390, hr: 132, maxHr: 156, feel: 3, gearId: "gear-bike", kudos: 9 },
  { ago: 16, sport: "run", name: "Long one, wind from the west", distanceM: 12400, movingSec: 74 * 60, elevM: 96, hr: 146, maxHr: 164, feel: 3, gearId: "gear-daily", notes: "Walked the last hill. Still counted it.", kudos: 11 },
  { ago: 15, sport: "hike", name: "Reservoir loop", distanceM: 9100, movingSec: 98 * 60, elevM: 240, hr: 118, maxHr: 142, feel: 2, gearId: "gear-daily", kudos: 4 },
  { ago: 13, sport: "run", name: "Strides on the flat", distanceM: 5400, movingSec: 29 * 60, elevM: 14, hr: 144, maxHr: 168, feel: 3, gearId: "gear-daily", kudos: 5 },
  { ago: 12, sport: "ride", name: "Lunch spin", distanceM: 28600, movingSec: 70 * 60, elevM: 210, hr: 128, maxHr: 149, feel: 2, gearId: "gear-bike", kudos: 2 },
  { ago: 11, sport: "run", name: "Tempo inside the easy", distanceM: 10100, movingSec: 52 * 60, elevM: 62, hr: 158, maxHr: 174, feel: 4, gearId: "gear-race", notes: "Twenty minutes honest. Legs still had the squat in them.", kudos: 14 },
  { ago: 9, sport: "run", name: "Recovery shuffle", distanceM: 7000, movingSec: 42 * 60, elevM: 30, hr: 136, maxHr: 148, feel: 2, gearId: "gear-daily", kudos: 3 },
  { ago: 8, sport: "swim", name: "Aerobic hundreds", distanceM: 1600, movingSec: 36 * 60, elevM: 0, hr: 128, maxHr: 146, feel: 3, gearId: "gear-daily", kudos: 1 },
  { ago: 7, sport: "run", name: "Long run, race flats", distanceM: 14200, movingSec: 82 * 60, elevM: 110, hr: 150, maxHr: 166, feel: 4, gearId: "gear-race", kudos: 18 },
  { ago: 5, sport: "ride", name: "Ridge loop with the club", distanceM: 41200, movingSec: 96 * 60, elevM: 480, hr: 136, maxHr: 162, feel: 3, gearId: "gear-bike", notes: "Sat in. Didn’t pull the climb.", kudos: 22 },
  { ago: 4, sport: "run", name: "River flat, quiet", distanceM: 6400, movingSec: 35 * 60, elevM: 28, hr: 140, maxHr: 155, feel: 2, gearId: "gear-daily", kudos: 4 },
  { ago: 3, sport: "row", name: "Erg, steady pieces", distanceM: 6000, movingSec: 26 * 60, elevM: 0, hr: 148, maxHr: 166, feel: 3, gearId: "gear-daily", kudos: 2 },
  { ago: 2, sport: "run", name: "Ten with the sunrise", distanceM: 10000, movingSec: 54 * 60, elevM: 70, hr: 147, maxHr: 163, feel: 3, gearId: "gear-daily", kudos: 8 },
];

function sampleGear(): Gear[] {
  return [
    { id: "gear-daily", name: "Daily trainers", kind: "shoes", distanceM: 486000, retired: false },
    { id: "gear-race", name: "Race flats", kind: "shoes", distanceM: 92000, retired: false },
    { id: "gear-bike", name: "Road bike", kind: "bike", distanceM: 1860000, retired: false },
  ];
}

function sampleActivities(now: Date): Activity[] {
  return ACTS.map((spec) => {
    const date = dayKey(atDaysAgo(now, spec.ago, 12, 0));
    return {
      id: `sample-a-${spec.ago}`,
      date,
      sport: spec.sport,
      name: spec.name,
      distanceM: spec.distanceM,
      movingSec: spec.movingSec,
      elevM: spec.elevM,
      avgHr: spec.hr,
      maxHr: spec.maxHr,
      feel: spec.feel,
      notes: spec.notes ?? "",
      route: routeFromSeed(`${spec.name}-${spec.ago}`),
      splits: buildSplits(spec.distanceM, spec.movingSec, spec.elevM, spec.name),
      gearId: spec.gearId,
      kudos: spec.kudos,
      praised: false,
    };
  });
}

function samplePlans(today: string): PlanItem[] {
  const row = (
    ago: number,
    kind: PlanItem["kind"],
    title: string,
    detail: string,
    sport: Sport | null,
    templateId: string | null,
    distanceM: number | null,
    durationMin: number | null,
    done: boolean,
  ): PlanItem => ({
    id: `sample-plan-${ago}-${kind}`,
    date: shiftDay(today, ago),
    kind,
    title,
    detail,
    sport,
    templateId,
    distanceM,
    durationMin,
    done,
  });
  return [
    row(-6, "endurance", "Easy 8k", "Conversational.", "run", null, 8000, 48, true),
    row(-5, "lift", "Pull", "Deadlift stays honest.", null, "pull", null, 65, true),
    row(-4, "rest", "Rest", "Walk only.", null, null, null, null, true),
    row(-3, "endurance", "Long run", "Even effort.", "run", null, 14000, 84, true),
    row(-2, "lift", "Push", "Bench, then leave it.", null, "push", null, 60, true),
    row(-1, "endurance", "Easy spin", "No hills you have to prove.", "ride", null, 30000, 75, true),
    row(0, "lift", "Legs", "Squat day. Miles can wait.", null, "legs", null, 70, false),
    row(1, "endurance", "Easy 8k", "Heart quiet. Full sentences.", "run", null, 8000, 48, false),
    row(2, "lift", "Push", "Press, not a max-out.", null, "push", null, 60, false),
    row(3, "rest", "Full rest", "Sleep is the session.", null, null, null, null, false),
    row(4, "endurance", "Long run", "Sixteen kilometers, even.", "run", null, 16000, 96, false),
    row(5, "endurance", "Easy ride", "Spin the legs out.", "ride", null, 35000, 80, false),
    row(6, "lift", "Pull", "Back and biceps.", null, "pull", null, 60, false),
  ];
}

function sampleRaces(today: string): Race[] {
  return [
    {
      id: "race-10k",
      name: "Park 10K",
      date: shiftDay(today, 17),
      sport: "run",
      distanceM: 10000,
      goalSec: 44 * 60,
      priority: "B",
      note: "Tune-up. Don’t race the first hill.",
    },
    {
      id: "race-half",
      name: "Harbor Half",
      date: shiftDay(today, 38),
      sport: "run",
      distanceM: 21097,
      goalSec: 95 * 60,
      priority: "A",
      note: "Even through mile 10. The barbell stays in the week.",
    },
  ];
}

function sampleBlock(today: string): Block {
  return {
    id: "block-harbor",
    name: "Harbor build",
    phase: "build",
    start: shiftDay(today, -14),
    weeks: 6,
    focus: "The long run grows. Lifting stays at three days. No junk intensity.",
  };
}

function sampleSegments() {
  return STARTER_SEGMENTS.map((s) => {
    if (s.id === "seg-river") return { ...s, bestSec: 4 * 60 + 12, efforts: 6 };
    if (s.id === "seg-bridge") return { ...s, bestSec: 2 * 60 + 48, efforts: 4 };
    if (s.id === "seg-loop") return { ...s, bestSec: 26 * 60, efforts: 3 };
    return s;
  });
}

function sampleClubs() {
  return STARTER_CLUBS.map((c) => (c.id === "club-dawn" || c.id === "club-iron" ? { ...c, joined: true } : c));
}

function sampleExperiments(today: string): Experiment[] {
  return [
    {
      id: "exp-sleep",
      question: "If I protect sleep, does soreness fall?",
      outcome: "soreness",
      start: shiftDay(today, -3),
      days: 7,
    },
  ];
}

export function buildSample(now = new Date()): DataSlice {
  const today = dayKey(now);
  const profile: Profile = {
    name: "Alex",
    units: "lb",
    goal: "strength",
    intention: "Build the half. Keep the barbell honest.",
  };

  const workouts: Workout[] = [
    makeWorkout(now, 20, "push", "Push", [
      ["bench", 165, 8],
      ["bench", 165, 7],
      ["bench", 165, 6],
      ["ohp", 95, 8],
      ["ohp", 95, 7],
      ["incline-db", 55, 10],
      ["incline-db", 55, 9],
      ["lateral", 15, 15],
      ["pushdown", 50, 12],
    ]),
    makeWorkout(now, 19, "pull", "Pull", [
      ["deadlift", 275, 4],
      ["deadlift", 275, 4],
      ["row", 135, 8],
      ["row", 135, 8],
      ["pullup", 0, 6],
      ["pullup", 0, 5],
      ["curl", 65, 10],
    ]),
    makeWorkout(now, 18, "legs", "Legs", [
      ["squat", 205, 6],
      ["squat", 205, 6],
      ["squat", 205, 5],
      ["rdl", 185, 8],
      ["rdl", 185, 8],
      ["lunge", 40, 10],
      ["legcurl", 90, 12],
      ["calf", 140, 12],
    ]),
    makeWorkout(now, 16, "push", "Push", [
      ["bench", 175, 6],
      ["bench", 175, 6],
      ["bench", 170, 6],
      ["ohp", 105, 6],
      ["ohp", 105, 5],
      ["incline-db", 60, 8],
      ["lateral", 20, 12],
      ["dip", 0, 8],
    ]),
    makeWorkout(now, 15, "pull", "Pull", [
      ["deadlift", 295, 3],
      ["deadlift", 295, 3],
      ["row", 155, 6],
      ["row", 155, 6],
      ["pullup", 0, 7],
      ["facepull", 40, 15],
      ["curl", 75, 8],
    ]),
    makeWorkout(now, 13, "legs", "Legs", [
      ["squat", 225, 5],
      ["squat", 225, 5],
      ["squat", 225, 5],
      ["rdl", 205, 6],
      ["hipthrust", 225, 8],
      ["legcurl", 100, 10],
      ["calf", 160, 12],
    ], "Hips felt better. Last squat stayed honest."),
    makeWorkout(now, 11, "push", "Push", [
      ["bench", 180, 5],
      ["bench", 180, 5],
      ["bench", 180, 5],
      ["ohp", 110, 6],
      ["incline-db", 65, 8],
      ["lateral", 20, 12],
      ["pushdown", 60, 10],
    ]),
    makeWorkout(now, 10, "pull", "Pull", [
      ["deadlift", 315, 3],
      ["deadlift", 315, 2],
      ["row", 165, 6],
      ["row", 165, 5],
      ["pullup", 0, 8],
      ["curl", 80, 8],
      ["hammer", 35, 10],
    ]),
    makeWorkout(now, 8, "legs", "Legs", [
      ["squat", 235, 5],
      ["squat", 235, 5],
      ["squat", 235, 4],
      ["rdl", 215, 6],
      ["lunge", 50, 8],
      ["hipthrust", 245, 8],
      ["calf", 180, 10],
    ]),
    makeWorkout(now, 6, "push", "Push", [
      ["bench", 185, 5],
      ["bench", 185, 5],
      ["bench", 185, 4],
      ["ohp", 115, 5],
      ["ohp", 115, 5],
      ["incline-db", 70, 8],
      ["lateral", 25, 12],
      ["dip", 0, 10],
    ]),
    makeWorkout(now, 5, "pull", "Pull", [
      ["deadlift", 315, 3],
      ["deadlift", 325, 2],
      ["row", 175, 5],
      ["row", 175, 5],
      ["pullup", 0, 8],
      ["pullup", 0, 6],
      ["facepull", 50, 12],
      ["curl", 85, 8],
    ], "Deadlift moved. Stopped while the back was still quiet."),
    makeWorkout(now, 1, "legs", "Legs", [
      ["squat", 245, 5],
      ["squat", 245, 5],
      ["squat", 245, 4],
      ["rdl", 225, 6],
      ["rdl", 225, 6],
      ["lunge", 50, 8],
      ["legcurl", 110, 10],
      ["hipthrust", 275, 8],
      ["calf", 200, 12],
    ]),
  ];

  const habitLogs: HabitLog[] = [];
  for (let ago = 1; ago <= 21; ago++) {
    const date = shiftDay(today, -ago);
    for (const habit of DEFAULT_HABITS) {
      const missRead = ago % 6 === 0 && habit.id === "read";
      const missMobility = ago % 7 === 0 && habit.id === "mobility";
      if (missRead || missMobility) continue;
      let value = habit.target;
      if (habit.id === "water") value = 6 + (ago % 3);
      if (habit.id === "steps") value = 7000 + (ago % 5) * 800;
      habitLogs.push({ habitId: habit.id, date, value });
    }
  }
  habitLogs.push({ habitId: "light", date: today, value: 1 });
  habitLogs.push({ habitId: "water", date: today, value: 5 });
  habitLogs.push({ habitId: "steps", date: today, value: 4200 });

  const meals: Meal[] = [];
  for (let ago = 1; ago <= 10; ago++) {
    if (ago % 4 === 0) continue;
    meals.push(...mealsFor(shiftDay(today, -ago), "full"));
  }
  meals.push(...mealsFor(today, "partial"));

  const body: BodyEntry[] = [];
  for (let ago = 20; ago >= 1; ago -= 3) {
    const i = (20 - ago) / 3;
    body.push({
      date: shiftDay(today, -ago),
      weight: Math.round((184.6 - i * 0.35) * 10) / 10,
      waist: Math.round((34.6 - i * 0.1) * 10) / 10,
      chest: 40.5,
      hips: Math.round((40.2 - i * 0.05) * 10) / 10,
      arm: Math.round((14.2 + i * 0.05) * 10) / 10,
    });
  }

  const checkins: CheckIn[] = [];
  for (let ago = 1; ago <= 14; ago++) {
    checkins.push({
      date: shiftDay(today, -ago),
      sleep: 6.5 + (ago % 4) * 0.5,
      energy: 3 + (ago % 3),
      mood: 3 + ((ago + 1) % 3),
      soreness: 2 + (ago % 3),
      note: "",
    });
  }

  return {
    tasks: [],
    routines: [],
    dayPlans: [],
    companionName: "",
    taskLists: [],
    focusHistory: [],
    usingSample: true,
    profile,
    targets: TARGETS_BY_GOAL.strength,
    weekTargets: { runM: 40000, rideM: 60000, liftSessions: 3 },
    restSeconds: 90,
    habits: DEFAULT_HABITS.map((h) => ({ ...h })),
    habitLogs,
    exercises: EXERCISES.map((e) => ({ ...e })),
    programId: "ppl",
    workouts,
    meals,
    body,
    checkins,
    activities: sampleActivities(now),
    gear: sampleGear(),
    segments: sampleSegments(),
    clubs: sampleClubs(),
    challenges: starterChallenges(today, true),
    routes: nearbyRoutes(),
    races: sampleRaces(today),
    block: sampleBlock(today),
    plans: samplePlans(today),
    experiments: sampleExperiments(today),
    bumps: {},
  };
}

export function buildFresh(profile: { name: string; units: Unit; goal: Goal; intention: string }): DataSlice {
  return {
    tasks: [],
    routines: [],
    dayPlans: [],
    companionName: "",
    taskLists: [],
    focusHistory: [],
    usingSample: false,
    profile: {
      name: profile.name.trim(),
      units: profile.units,
      goal: profile.goal,
      intention: profile.intention.trim() || "Show up, even if it’s short.",
    },
    targets: { ...TARGETS_BY_GOAL[profile.goal] },
    weekTargets: { ...DEFAULT_WEEK },
    restSeconds: 90,
    habits: DEFAULT_HABITS.map((h) => ({ ...h })),
    habitLogs: [],
    exercises: EXERCISES.map((e) => ({ ...e })),
    programId: "ppl",
    workouts: [],
    meals: [],
    body: [],
    checkins: [],
    activities: [],
    gear: [],
    segments: STARTER_SEGMENTS.map((s) => ({ ...s })),
    clubs: STARTER_CLUBS.map((c) => ({ ...c })),
    challenges: starterChallenges(dayKey(), false),
    routes: nearbyRoutes(),
    races: [],
    block: null,
    plans: [],
    experiments: [],
    bumps: {},
  };
}
