import type { DayPlan } from "./life-hub";
import type { TaskRoutine } from "./routines";
import type { LifeTask, CustomTaskList, FocusSession } from "./tasks";
export type Unit = "lb" | "kg";
export type Goal = "strength" | "lean" | "endurance" | "consistency";
export type Pattern = "push" | "pull" | "legs" | "core" | "conditioning";
export type HabitIcon = "sun" | "droplets" | "footprints" | "book" | "moon" | "move" | "flame";
export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";
export type Tab = "today" | "tasks" | "move" | "train" | "plan" | "fuel" | "study" | "progress" | "you";
export type Sport = "run" | "ride" | "swim" | "hike" | "row" | "walk";
export type PlanKind = "lift" | "endurance" | "rest";
export type Phase = "base" | "build" | "peak" | "taper" | "recover";
export type GearKind = "shoes" | "bike" | "other";
export type RacePriority = "A" | "B" | "C";

export type Profile = {
  name: string;
  units: Unit;
  goal: Goal;
  intention: string;
};

export type Targets = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type Exercise = {
  id: string;
  name: string;
  muscle: string;
  pattern: Pattern;
};

export type ProgramExercise = {
  exerciseId: string;
  sets: number;
  reps: string;
  restSec?: number;
  superset?: string;
  warmupSets?: number;
};

export type ProgramDay = {
  id: string;
  name: string;
  focus: string;
  exercises: ProgramExercise[];
};

export type Program = {
  id: string;
  name: string;
  blurb: string;
  days: ProgramDay[];
};

export type WorkoutSet = {
  id: string;
  exerciseId: string;
  weight: number;
  reps: number;
  warmup?: boolean;
};

export type Workout = {
  id: string;
  date: string;
  templateId: string | null;
  name: string;
  startedAt: number;
  finishedAt: number | null;
  notes: string;
  exerciseIds: string[];
  pairs?: string[][];
  sets: WorkoutSet[];
};

export type Habit = {
  id: string;
  name: string;
  kind: "check" | "count";
  target: number;
  step: number;
  unit: string;
  icon: HabitIcon;
};

export type HabitLog = {
  habitId: string;
  date: string;
  value: number;
};

export type Meal = {
  id: string;
  date: string;
  slot: MealSlot;
  name: string;
  protein: number;
  carbs: number;
  fat: number;
  kcal: number;
};

export type BodyEntry = {
  date: string;
  weight: number | null;
  waist: number | null;
  chest: number | null;
  hips: number | null;
  arm: number | null;
};

export type CheckIn = {
  date: string;
  sleep: number;
  energy: number;
  mood: number;
  soreness: number;
  note: string;
};

export type Split = {
  label: string;
  distanceM: number;
  sec: number;
  elevM: number;
};

export type Activity = {
  id: string;
  date: string;
  sport: Sport;
  name: string;
  distanceM: number;
  movingSec: number;
  elevM: number;
  avgHr: number | null;
  maxHr: number | null;
  feel: number;
  notes: string;
  route: number[];
  splits: Split[];
  gearId: string | null;
  kudos: number;
  praised: boolean;
};

export type Gear = {
  id: string;
  name: string;
  kind: GearKind;
  distanceM: number;
  retired: boolean;
};

export type Segment = {
  id: string;
  name: string;
  sport: Sport;
  distanceM: number;
  bestSec: number;
  efforts: number;
};

export type Club = {
  id: string;
  name: string;
  sport: Sport | "all";
  members: number;
  blurb: string;
  joined: boolean;
};

export type Challenge = {
  id: string;
  name: string;
  sport: Sport | "all";
  metric: "distance" | "sessions" | "elev";
  target: number;
  start: string;
  end: string;
  joined: boolean;
};

export type SavedRoute = {
  id: string;
  name: string;
  sport: Sport;
  distanceM: number;
  elevM: number;
  area: string;
  route: number[];
};

export type Race = {
  id: string;
  name: string;
  date: string;
  sport: Sport;
  distanceM: number;
  goalSec: number | null;
  priority: RacePriority;
  note: string;
};

export type Block = {
  id: string;
  name: string;
  phase: Phase;
  start: string;
  weeks: number;
  focus: string;
};

export type PlanHold = {
  kind: PlanKind;
  title: string;
  detail: string;
  sport: Sport | null;
  templateId: string | null;
  distanceM: number | null;
  durationMin: number | null;
};

export type PlanItem = {
  id: string;
  date: string;
  kind: PlanKind;
  title: string;
  detail: string;
  sport: Sport | null;
  templateId: string | null;
  distanceM: number | null;
  durationMin: number | null;
  done: boolean;
  eased?: boolean;
  short?: boolean;
  hold?: PlanHold | null;
};

export type WeekTargets = {
  runM: number;
  rideM: number;
  liftSessions: number;
};

export type ExperimentOutcome = "readiness" | "sleep" | "soreness";

export type Experiment = {
  id: string;
  question: string;
  outcome: ExperimentOutcome;
  start: string;
  days: number;
};

export type StudyLens = "if" | "lab" | "drill" | "notes" | "quiz" | "coach";

export type ActivityDraft = {
  sport: Sport;
  name: string;
  distanceM: number | null;
  durationMin: number | null;
  planId: string | null;
};

export type DataSlice = {
  tasks: LifeTask[];
  routines: TaskRoutine[];
  dayPlans: DayPlan[];
  companionName: string;
  taskLists: CustomTaskList[];
  focusHistory: FocusSession[];
  usingSample: boolean;
  profile: Profile;
  targets: Targets;
  weekTargets: WeekTargets;
  restSeconds: number;
  habits: Habit[];
  habitLogs: HabitLog[];
  exercises: Exercise[];
  programId: string;
  workouts: Workout[];
  meals: Meal[];
  body: BodyEntry[];
  checkins: CheckIn[];
  activities: Activity[];
  gear: Gear[];
  segments: Segment[];
  clubs: Club[];
  challenges: Challenge[];
  routes: SavedRoute[];
  races: Race[];
  block: Block | null;
  plans: PlanItem[];
  experiments: Experiment[];
  bumps: Record<string, number>;
};
