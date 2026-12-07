import type { Exercise, Goal, Habit, Meal, Pattern, Program, Targets } from "./types";

export const EXERCISES: Exercise[] = [
  { id: "bench", name: "Bench press", muscle: "Chest", pattern: "push" },
  { id: "incline-db", name: "Incline dumbbell press", muscle: "Chest", pattern: "push" },
  { id: "ohp", name: "Overhead press", muscle: "Shoulders", pattern: "push" },
  { id: "lateral", name: "Lateral raise", muscle: "Shoulders", pattern: "push" },
  { id: "dip", name: "Dip", muscle: "Chest", pattern: "push" },
  { id: "pushdown", name: "Triceps pushdown", muscle: "Triceps", pattern: "push" },
  { id: "pushup", name: "Push-up", muscle: "Chest", pattern: "push" },
  { id: "fly", name: "Cable fly", muscle: "Chest", pattern: "push" },
  { id: "deadlift", name: "Deadlift", muscle: "Back", pattern: "pull" },
  { id: "pullup", name: "Pull-up", muscle: "Back", pattern: "pull" },
  { id: "row", name: "Barbell row", muscle: "Back", pattern: "pull" },
  { id: "latpull", name: "Lat pulldown", muscle: "Back", pattern: "pull" },
  { id: "facepull", name: "Face pull", muscle: "Rear delts", pattern: "pull" },
  { id: "curl", name: "Barbell curl", muscle: "Biceps", pattern: "pull" },
  { id: "hammer", name: "Hammer curl", muscle: "Biceps", pattern: "pull" },
  { id: "squat", name: "Back squat", muscle: "Quads", pattern: "legs" },
  { id: "front-squat", name: "Front squat", muscle: "Quads", pattern: "legs" },
  { id: "rdl", name: "Romanian deadlift", muscle: "Hamstrings", pattern: "legs" },
  { id: "lunge", name: "Walking lunge", muscle: "Quads", pattern: "legs" },
  { id: "legpress", name: "Leg press", muscle: "Quads", pattern: "legs" },
  { id: "legcurl", name: "Leg curl", muscle: "Hamstrings", pattern: "legs" },
  { id: "calf", name: "Calf raise", muscle: "Calves", pattern: "legs" },
  { id: "hipthrust", name: "Hip thrust", muscle: "Glutes", pattern: "legs" },
  { id: "plank", name: "Plank", muscle: "Core", pattern: "core" },
  { id: "legraise", name: "Hanging leg raise", muscle: "Core", pattern: "core" },
  { id: "crunch", name: "Cable crunch", muscle: "Core", pattern: "core" },
  { id: "run", name: "Run", muscle: "Conditioning", pattern: "conditioning" },
  { id: "row-erg", name: "Row erg", muscle: "Conditioning", pattern: "conditioning" },
  { id: "bike", name: "Bike", muscle: "Conditioning", pattern: "conditioning" },
  { id: "jumprope", name: "Jump rope", muscle: "Conditioning", pattern: "conditioning" },
];

const pushDay = {
  id: "push",
  name: "Push",
  focus: "Chest, shoulders, triceps",
  exercises: [
    { exerciseId: "bench", sets: 4, reps: "6–8", restSec: 180, warmupSets: 2 },
    { exerciseId: "ohp", sets: 3, reps: "6–8", restSec: 150, warmupSets: 2 },
    { exerciseId: "incline-db", sets: 3, reps: "8–10", restSec: 90, superset: "A" },
    { exerciseId: "lateral", sets: 3, reps: "12–15", restSec: 90, superset: "A" },
    { exerciseId: "pushdown", sets: 3, reps: "10–12", restSec: 75, superset: "B" },
    { exerciseId: "dip", sets: 2, reps: "8–12", restSec: 75, superset: "B" },
  ],
};

const pullDay = {
  id: "pull",
  name: "Pull",
  focus: "Back and biceps",
  exercises: [
    { exerciseId: "deadlift", sets: 3, reps: "3–5", restSec: 180, warmupSets: 2 },
    { exerciseId: "row", sets: 4, reps: "6–8", restSec: 150, warmupSets: 1 },
    { exerciseId: "pullup", sets: 3, reps: "6–10", restSec: 120 },
    { exerciseId: "facepull", sets: 3, reps: "12–15", restSec: 60, superset: "A" },
    { exerciseId: "curl", sets: 3, reps: "8–12", restSec: 75, superset: "B" },
    { exerciseId: "hammer", sets: 2, reps: "10–12", restSec: 75, superset: "B" },
  ],
};

const legsDay = {
  id: "legs",
  name: "Legs",
  focus: "Squat, hinge, calves",
  exercises: [
    { exerciseId: "squat", sets: 4, reps: "5–8", restSec: 180, warmupSets: 2 },
    { exerciseId: "rdl", sets: 3, reps: "6–8", restSec: 150, warmupSets: 1 },
    { exerciseId: "lunge", sets: 3, reps: "8–10", restSec: 90, superset: "A" },
    { exerciseId: "legcurl", sets: 3, reps: "10–12", restSec: 75, superset: "A" },
    { exerciseId: "hipthrust", sets: 3, reps: "8–10", restSec: 120 },
    { exerciseId: "calf", sets: 4, reps: "10–15", restSec: 60 },
  ],
};

export const PROGRAMS: Program[] = [
  {
    id: "ppl",
    name: "Push / Pull / Legs",
    blurb: "Three sessions, repeat. The reliable week.",
    days: [pushDay, pullDay, legsDay],
  },
  {
    id: "ul",
    name: "Upper / Lower",
    blurb: "Four days if you pair each twice. Two if life is full.",
    days: [
      {
        id: "upper",
        name: "Upper",
        focus: "Press and pull",
        exercises: [
          { exerciseId: "bench", sets: 4, reps: "6–8", restSec: 180, warmupSets: 2 },
          { exerciseId: "row", sets: 4, reps: "6–8", restSec: 150, warmupSets: 1 },
          { exerciseId: "ohp", sets: 3, reps: "8–10", restSec: 90, superset: "A", warmupSets: 1 },
          { exerciseId: "pullup", sets: 3, reps: "6–10", restSec: 90, superset: "A" },
          { exerciseId: "lateral", sets: 3, reps: "12–15", restSec: 60, superset: "B" },
          { exerciseId: "curl", sets: 2, reps: "10–12", restSec: 60, superset: "B" },
        ],
      },
      {
        id: "lower",
        name: "Lower",
        focus: "Squat and hinge",
        exercises: [
          { exerciseId: "squat", sets: 4, reps: "5–8", restSec: 180, warmupSets: 2 },
          { exerciseId: "rdl", sets: 3, reps: "6–8", restSec: 150, warmupSets: 1 },
          { exerciseId: "lunge", sets: 3, reps: "8 each", restSec: 75, superset: "A" },
          { exerciseId: "legcurl", sets: 3, reps: "10–12", restSec: 75, superset: "A" },
          { exerciseId: "calf", sets: 3, reps: "12–15", restSec: 45, superset: "B" },
          { exerciseId: "plank", sets: 3, reps: "40 sec", restSec: 45, superset: "B" },
        ],
      },
    ],
  },
  {
    id: "full",
    name: "Full body",
    blurb: "Three lifts that cover the body. Good when days are scarce.",
    days: [
      {
        id: "full-a",
        name: "Full A",
        focus: "Squat, bench, row",
        exercises: [
          { exerciseId: "squat", sets: 3, reps: "5–8", restSec: 180, warmupSets: 2 },
          { exerciseId: "bench", sets: 3, reps: "6–8", restSec: 150, warmupSets: 2 },
          { exerciseId: "row", sets: 3, reps: "6–8", restSec: 120, warmupSets: 1 },
          { exerciseId: "rdl", sets: 2, reps: "8–10", restSec: 60, superset: "A" },
          { exerciseId: "plank", sets: 3, reps: "40 sec", restSec: 45, superset: "A" },
        ],
      },
      {
        id: "full-b",
        name: "Full B",
        focus: "Hinge, press, pull",
        exercises: [
          { exerciseId: "deadlift", sets: 3, reps: "3–5", restSec: 180, warmupSets: 2 },
          { exerciseId: "ohp", sets: 3, reps: "6–8", restSec: 150, warmupSets: 1 },
          { exerciseId: "pullup", sets: 3, reps: "6–10", restSec: 120 },
          { exerciseId: "lunge", sets: 2, reps: "8 each", restSec: 60, superset: "A" },
          { exerciseId: "curl", sets: 2, reps: "10–12", restSec: 45, superset: "A" },
        ],
      },
    ],
  },
];

export const DEFAULT_HABITS: Habit[] = [
  { id: "light", name: "Morning light", kind: "check", target: 1, step: 1, unit: "", icon: "sun" },
  { id: "water", name: "Water", kind: "count", target: 8, step: 1, unit: "glasses", icon: "droplets" },
  { id: "steps", name: "Steps", kind: "count", target: 8000, step: 1000, unit: "steps", icon: "footprints" },
  { id: "mobility", name: "Mobility", kind: "check", target: 1, step: 1, unit: "", icon: "move" },
  { id: "read", name: "Read", kind: "check", target: 1, step: 1, unit: "", icon: "book" },
  {
    id: "downshift",
    name: "Phone down before bed",
    kind: "check",
    target: 1,
    step: 1,
    unit: "",
    icon: "moon",
  },
];

export const TARGETS_BY_GOAL: Record<Goal, Targets> = {
  strength: { kcal: 2900, protein: 190, carbs: 330, fat: 80 },
  lean: { kcal: 2100, protein: 180, carbs: 170, fat: 65 },
  endurance: { kcal: 2700, protein: 150, carbs: 360, fat: 70 },
  consistency: { kcal: 2400, protein: 160, carbs: 250, fat: 75 },
};

export const GOAL_LABEL: Record<Goal, string> = {
  strength: "Get stronger",
  lean: "Lean out",
  endurance: "Build an engine",
  consistency: "Just show up",
};

export const MEAL_PRESETS: Omit<Meal, "id" | "date">[] = [
  { name: "Eggs and oats", slot: "breakfast", protein: 32, carbs: 48, fat: 18, kcal: 482 },
  { name: "Greek yogurt bowl", slot: "breakfast", protein: 35, carbs: 42, fat: 8, kcal: 380 },
  { name: "Protein shake", slot: "snack", protein: 30, carbs: 8, fat: 3, kcal: 180 },
  { name: "Chicken, rice, greens", slot: "lunch", protein: 48, carbs: 62, fat: 12, kcal: 548 },
  { name: "Turkey sandwich", slot: "lunch", protein: 36, carbs: 46, fat: 14, kcal: 454 },
  { name: "Salmon and potatoes", slot: "dinner", protein: 42, carbs: 40, fat: 22, kcal: 526 },
  { name: "Steak and rice", slot: "dinner", protein: 52, carbs: 55, fat: 20, kcal: 608 },
  { name: "Tofu rice bowl", slot: "dinner", protein: 32, carbs: 58, fat: 16, kcal: 504 },
  { name: "Cottage cheese", slot: "snack", protein: 24, carbs: 8, fat: 5, kcal: 173 },
  { name: "Protein bar", slot: "snack", protein: 20, carbs: 24, fat: 8, kcal: 248 },
];

export const PATTERNS: { id: Pattern; label: string }[] = [
  { id: "push", label: "Push" },
  { id: "pull", label: "Pull" },
  { id: "legs", label: "Legs" },
  { id: "core", label: "Core" },
  { id: "conditioning", label: "Cardio" },
];

export const LB_PER_KG = 2.2046226218;

export function measureUnit(unit: "lb" | "kg"): string {
  return unit === "lb" ? "in" : "cm";
}
