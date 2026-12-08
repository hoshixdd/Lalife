import { cleanDayPlans, planTasks, type TimeSlot } from "./life-hub";
import { cleanRoutines, instantiateRoutine, type TaskRoutine } from "./routines";
import { cleanTasks, cleanFocusHistory, toggleLifeTask, skipLifeTask, editTaskSeries, reorderLifeTasks, TASK_LISTS, type FocusSession, type LifeTask } from "./tasks";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { bootDate } from "./clock";
import { LB_PER_KG, TARGETS_BY_GOAL } from "./catalog";
import { dayKey, shiftDay, uid } from "./dates";
import { getProgram, habitsDone, isPr, macrosFor, streak } from "./metrics";
import { celebrate, isMilestone } from "./delight";
import { bumpsAfter, easeLift, pullMissed, shouldEase, undoEase } from "./adapt";
import { withDefaults } from "./normalize";
import { buildFresh, buildSample } from "./sample";
import type {
  ActivityDraft,
  Block,
  BodyEntry,
  CheckIn,
  DataSlice,
  Exercise,
  ExperimentOutcome,
  Gear,
  GearKind,
  Goal,
  Habit,
  HabitIcon,
  Meal,
  Pattern,
  Phase,
  PlanItem,
  Race,
  Sport,
  StudyLens,
  Tab,
  Unit,
  WeekTargets,
  WorkoutSet,
} from "./types";
import { buildSplits, coveredSegments, PHASES, routeFromSeed } from "./world";

type Ui = {
  tab: Tab;
  studyLens: StudyLens;
  sessionOpen: boolean;
  recordOpen: boolean;
  recordSport: Sport | null;
  rest: { endsAt: number; total: number } | null;
  composer: ActivityDraft | null;
};

type Actions = {
  saveDayPlan: (date: string, picks: string[], slots: Record<string, TimeSlot>) => string | null;
  nameCompanion: (name: string) => void;
  saveRoutine: (routine: TaskRoutine) => boolean;
  removeRoutine: (id: string) => void;
  launchRoutine: (id: string, date: string) => number;
  personalize: (profile: { name: string; units: Unit; goal: Goal; intention: string }) => void;
  saveTask: (task: LifeTask, scope?: "single" | "series") => void;
  skipTask: (id: string) => void;
  reorderTasks: (from: string, before: string) => void;
  bulkTasks: (ids: string[], action: "complete" | "move" | "reschedule", value?: string) => void;
  saveTaskList: (id: string | null, name: string) => boolean;
  removeTaskList: (id: string) => void;
  addFocusSession: (session: FocusSession) => void;
  markTaskReminder: (id: string, token: string) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  restoreTask: (task: LifeTask) => void;
  setTab: (tab: Tab) => void;
  setStudyLens: (lens: StudyLens) => void;
  openSession: () => void;
  closeSession: () => void;
  openRecord: (sport?: Sport) => void;
  closeRecord: () => void;
  setProfile: (patch: Partial<DataSlice["profile"]>) => void;
  setUnits: (units: Unit) => void;
  setTargets: (patch: Partial<DataSlice["targets"]>) => void;
  applyGoalTargets: (goal: Goal) => void;
  setRestSeconds: (seconds: number) => void;
  setHabitValue: (habitId: string, date: string, value: number) => void;
  addHabit: (habit: { name: string; kind: Habit["kind"]; target: number; unit: string }) => void;
  removeHabit: (habitId: string) => void;
  startWorkout: (templateId: string | null, name: string, exerciseIds: string[]) => void;
  addExerciseToActive: (exerciseId: string) => void;
  removeExerciseFromActive: (exerciseId: string) => void;
  logSet: (exerciseId: string, weight: number, reps: number, kind?: "work" | "warmup") => boolean;
  linkWithNext: (exerciseId: string) => void;
  updateSet: (setId: string, patch: Partial<Pick<WorkoutSet, "weight" | "reps">>) => void;
  removeSet: (setId: string) => void;
  setNotes: (notes: string) => void;
  finishWorkout: () => void;
  discardWorkout: () => void;
  deleteWorkout: (id: string) => void;
  addExercise: (input: { name: string; muscle: string; pattern: Pattern }) => string;
  setProgram: (programId: string) => void;
  addMeal: (meal: Omit<Meal, "id">) => void;
  removeMeal: (id: string) => void;
  saveBody: (entry: BodyEntry) => void;
  saveCheckin: (entry: CheckIn) => void;
  startRest: () => void;
  bumpRest: (extra: number) => void;
  clearRest: () => void;
  openComposer: (draft: ActivityDraft) => void;
  clearComposer: () => void;
  logActivity: (input: {
    sport: Sport;
    name: string;
    distanceM: number;
    movingSec: number;
    elevM: number;
    avgHr: number | null;
    feel: number;
    notes: string;
    gearId: string | null;
    route: number[] | null;
    planId: string | null;
    maxHr?: number | null;
  }) => string[];
  deleteActivity: (id: string) => void;
  togglePraise: (id: string) => void;
  addGear: (input: { name: string; kind: GearKind }) => void;
  retireGear: (id: string) => void;
  toggleClub: (id: string) => void;
  toggleChallenge: (id: string) => void;
  saveRouteFromActivity: (activityId: string) => boolean;
  addPlan: (item: Omit<PlanItem, "id" | "done">) => void;
  togglePlan: (id: string) => void;
  removePlan: (id: string) => void;
  easeNext: () => boolean;
  undoEased: (id: string) => void;
  pullMissedForward: () => void;
  addRace: (race: Omit<Race, "id">) => void;
  removeRace: (id: string) => void;
  setWeekTargets: (patch: Partial<WeekTargets>) => void;
  startBlock: () => void;
  setBlock: (patch: Partial<Pick<Block, "name" | "focus" | "weeks" | "phase">>) => void;
  cyclePhase: () => void;
  startExperiment: (input: { question: string; outcome: ExperimentOutcome }) => void;
  endExperiment: (id: string) => void;
  startFresh: (profile: { name: string; units: Unit; goal: Goal; intention: string }) => void;
  loadSample: () => void;
  shiftDates: (delta: number) => void;
  importData: (data: DataSlice) => void;
};

export type EmberState = DataSlice & Ui & Actions;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function convertNum(n: number | null, factor: number): number | null {
  if (n == null) return null;
  return round1(n * factor);
}

const initial = buildSample(bootDate());

export const useEmber = create<EmberState>()(
  persist(
    (set, get) => ({
      ...initial,
      tab: "today",
      studyLens: "lab",
      sessionOpen: false,
      recordOpen: false,
      recordSport: null,
      rest: null,
      composer: null,

      saveDayPlan: (date, picks, slots) => {
        const result = planTasks(get().tasks,date,picks,slots);
        if(result.error || !result.tasks || !result.plan) return result.error || "Could not save your plan.";
        set({tasks:result.tasks,dayPlans:cleanDayPlans([...get().dayPlans.filter((p)=>p.date!==date),result.plan])});
        return null;
      },
      nameCompanion: (name) => set({companionName:name.trim().slice(0,30)}),
      saveRoutine: (routine) => {
        const state = get();
        const clean = cleanRoutines([routine])[0];
        if (!clean || (!state.routines.some((r) => r.id === clean.id) && state.routines.length >= 30)) return false;
        set({ routines: [...state.routines.filter((r) => r.id !== clean.id), clean] });
        return true;
      },
      removeRoutine: (id) => set({ routines: get().routines.filter((r) => r.id !== id) }),
      launchRoutine: (id, date) => {
        const state = get();
        const routine = state.routines.find((r) => r.id === id);
        if (!routine || state.tasks.some((t) => t.routineId === id && t.due === date)) return 0;
        const order = Math.max(0, ...state.tasks.map((t) => t.order ?? 0));
        const tasks = instantiateRoutine(routine, date, () => uid("task")).map((task, index) => ({ ...task, order: order + index + 1 }));
        if (tasks.length) set({ tasks: [...state.tasks, ...tasks] });
        return tasks.length;
      },
      personalize: (profile) => {
        const { tasks, taskLists, focusHistory, routines, dayPlans, companionName } = get();
        set({ ...buildFresh(profile), tasks, taskLists, focusHistory, routines, dayPlans, companionName, tab: "today", sessionOpen: false, recordOpen: false, rest: null, composer: null });
      },
      saveTask: (task, scope = "single") => {
        const state = get();
        const clean = cleanTasks([task], state.taskLists)[0];
        if (!clean) return;
        const original = state.tasks.find((t) => t.id === clean.id);
        const exists = Boolean(original);
        if (original && scope === "single" && (original.repeat !== "none" || original.recurrenceBase)) clean.recurrenceBase = original.recurrenceBase ?? { ...original, recurrenceBase: undefined };
        if (scope === "series") clean.recurrenceBase = undefined;
        if (!exists) clean.order = Math.max(0, ...state.tasks.map((t) => t.order ?? 0)) + 1;
        set({ tasks: exists ? scope === "series" ? editTaskSeries(state.tasks, clean) : state.tasks.map((t) => t.id === clean.id ? clean : t) : [...state.tasks, clean] });
      },
      toggleTask: (id) => set({ tasks: toggleLifeTask(get().tasks, id, dayKey(), uid("task")) }),
      skipTask: (id) => set({ tasks: skipLifeTask(get().tasks, id, dayKey(), uid("task")) }),
      reorderTasks: (from, before) => set({ tasks: reorderLifeTasks(get().tasks, from, before) }),
      bulkTasks: (ids, action, value = "") => {
        const state = get();
        const selected = new Set(ids);
        let tasks = state.tasks;
        if (action === "complete") {
          for (const id of ids) if (tasks.some((t) => t.id === id && !t.completedAt)) tasks = toggleLifeTask(tasks, id, dayKey(), uid("task"));
        } else tasks = cleanTasks(tasks.map((t) => !selected.has(t.id) || t.completedAt ? t : action === "move" ? { ...t, list: value, recurrenceBase: t.recurrenceBase ?? (t.repeat !== "none" ? { ...t, recurrenceBase: undefined } : undefined) } : { ...t, due: value, reminderSentFor: "", recurrenceBase: t.recurrenceBase ?? (t.repeat !== "none" ? { ...t, recurrenceBase: undefined } : undefined) }), state.taskLists);
        set({ tasks });
      },
      saveTaskList: (id, name) => {
        const clean = name.trim().slice(0, 50);
        const state = get();
        const duplicate = [...Object.values(TASK_LISTS), ...state.taskLists.filter((l) => l.id !== id).map((l) => l.name)].some((label) => label.toLowerCase() === clean.toLowerCase());
        if (!clean || duplicate || (!id && state.taskLists.length >= 50)) return false;
        set({ taskLists: id ? state.taskLists.map((l) => l.id === id ? { ...l, name: clean } : l) : [...state.taskLists, { id: uid("list"), name: clean }] });
        return true;
      },
      removeTaskList: (id) => {
        set({ taskLists: get().taskLists.filter((l) => l.id !== id), tasks: get().tasks.map((t) => ({ ...t, list: t.list === id ? "personal" : t.list, recurrenceBase: t.recurrenceBase ? { ...t.recurrenceBase, list: t.recurrenceBase.list === id ? "personal" : t.recurrenceBase.list } : undefined })) });
      },
      addFocusSession: (session) => {
        const clean = cleanFocusHistory([session])[0];
        if (clean && !get().focusHistory.some((s) => s.id === clean.id)) set({ focusHistory: [...get().focusHistory, clean].slice(-5000) });
      },
      markTaskReminder: (id, token) => set({ tasks: get().tasks.map((t) => t.id === id ? { ...t, reminderSentFor: token } : t) }),
      removeTask: (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) }),
      restoreTask: (task) => { if (!get().tasks.some((t) => t.id === task.id)) set({ tasks: [...get().tasks, task] }); },
      setTab: (tab) => set({ tab, sessionOpen: false, recordOpen: false, recordSport: null }),
      setStudyLens: (studyLens) => set({ studyLens }),
      openSession: () => set({ sessionOpen: true, recordOpen: false, recordSport: null, tab: "train" }),
      closeSession: () => set({ sessionOpen: false }),
      openRecord: (sport) => set({ recordOpen: true, sessionOpen: false, tab: "move", recordSport: sport ?? null }),
      closeRecord: () => set({ recordOpen: false, recordSport: null }),

      setProfile: (patch) => set({ profile: { ...get().profile, ...patch } }),

      setUnits: (units) => {
        const current = get();
        if (current.profile.units === units) return;
        const toKg = units === "kg";
        const weightFactor = toKg ? 1 / LB_PER_KG : LB_PER_KG;
        const lengthFactor = toKg ? 2.54 : 1 / 2.54;
        set({
          profile: { ...current.profile, units },
          workouts: current.workouts.map((w) => ({
            ...w,
            sets: w.sets.map((s) => ({ ...s, weight: round1(s.weight * weightFactor) })),
          })),
          body: current.body.map((b) => ({
            ...b,
            weight: convertNum(b.weight, weightFactor),
            waist: convertNum(b.waist, lengthFactor),
            chest: convertNum(b.chest, lengthFactor),
            hips: convertNum(b.hips, lengthFactor),
            arm: convertNum(b.arm, lengthFactor),
          })),
        });
      },

      setTargets: (patch) => set({ targets: { ...get().targets, ...patch } }),

      applyGoalTargets: (goal) => {
        set({ profile: { ...get().profile, goal }, targets: { ...TARGETS_BY_GOAL[goal] } });
      },

      setRestSeconds: (seconds) => set({ restSeconds: seconds }),

      setHabitValue: (habitId, date, value) => {
        const prev = get();
        const before = streak(prev.habits, prev.habitLogs, prev.workouts);
        const beforeDone = prev.habits.length > 0 && habitsDone(prev.habits, prev.habitLogs, date) >= prev.habits.length;
        const next = Math.max(0, value);
        const logs = prev.habitLogs.filter((l) => !(l.habitId === habitId && l.date === date));
        if (next > 0) logs.push({ habitId, date, value: next });
        set({ habitLogs: logs });
        const afterState = get();
        const after = streak(afterState.habits, afterState.habitLogs, afterState.workouts);
        if (isMilestone(after) && after > before) celebrate("streak");
        const afterDone = afterState.habits.length > 0 && habitsDone(afterState.habits, afterState.habitLogs, date) >= afterState.habits.length;
        if (!beforeDone && afterDone && date === dayKey()) celebrate("goal");
      },

      addHabit: (habit) => {
        const icon: HabitIcon = habit.kind === "count" ? "flame" : "flame";
        const step = habit.target >= 500 ? 500 : 1;
        const next: Habit = {
          id: uid("habit"),
          name: habit.name.trim(),
          kind: habit.kind,
          target: Math.max(1, habit.target),
          step,
          unit: habit.unit.trim(),
          icon,
        };
        if (!next.name) return;
        set({ habits: [...get().habits, next] });
      },

      removeHabit: (habitId) =>
        set({
          habits: get().habits.filter((h) => h.id !== habitId),
          habitLogs: get().habitLogs.filter((l) => l.habitId !== habitId),
        }),

      startWorkout: (templateId, name, exerciseIds) => {
        const existing = get().workouts.find((w) => !w.finishedAt);
        if (existing) {
          set({ sessionOpen: true, tab: "train" });
          return;
        }
        const day = getProgram(get().programId).days.find((d) => d.id === templateId);
        const letters = new Map<string, string[]>();
        for (const id of exerciseIds) {
          const letter = day?.exercises.find((ex) => ex.exerciseId === id)?.superset;
          if (!letter) continue;
          letters.set(letter, [...(letters.get(letter) ?? []), id]);
        }
        const workout = {
          id: uid("w"),
          date: dayKey(),
          templateId,
          name,
          startedAt: Date.now(),
          finishedAt: null,
          notes: "",
          exerciseIds,
          pairs: [...letters.values()].filter((group) => group.length > 1),
          sets: [],
        };
        set({ workouts: [...get().workouts, workout], sessionOpen: true, tab: "train" });
      },

      addExerciseToActive: (exerciseId) => {
        set({
          workouts: get().workouts.map((w) => {
            if (w.finishedAt) return w;
            if (w.exerciseIds.includes(exerciseId)) return w;
            return { ...w, exerciseIds: [...w.exerciseIds, exerciseId] };
          }),
        });
      },

      removeExerciseFromActive: (exerciseId) => {
        set({
          workouts: get().workouts.map((w) => {
            if (w.finishedAt) return w;
            return {
              ...w,
              exerciseIds: w.exerciseIds.filter((id) => id !== exerciseId),
              pairs: (w.pairs ?? []).map((group) => group.filter((id) => id !== exerciseId)).filter((group) => group.length > 1),
              sets: w.sets.filter((s) => s.exerciseId !== exerciseId),
            };
          }),
        });
      },

      logSet: (exerciseId, weight, reps, kind = "work") => {
        const state = get();
        const active = state.workouts.find((w) => !w.finishedAt);
        if (!active || reps <= 0) return false;
        const warmup = kind === "warmup";
        const setRow: WorkoutSet = { id: uid("set"), exerciseId, weight: Math.max(0, weight), reps, warmup };
        const withSet = state.workouts.map((w) => (w.id === active.id ? { ...w, sets: [...w.sets, setRow] } : w));
        const pr = warmup ? false : isPr(withSet, exerciseId, setRow.weight, setRow.reps, setRow.id);
        const day = getProgram(state.programId).days.find((d) => d.id === active.templateId);
        const prescribed = day?.exercises.find((ex) => ex.exerciseId === exerciseId)?.restSec ?? state.restSeconds;
        const group = (active.pairs ?? []).find((g) => g.includes(exerciseId));
        const between = group != null && group[group.length - 1] !== exerciseId;
        const seconds = warmup ? 45 : between ? 20 : prescribed;
        const endsAt = Date.now() + seconds * 1000;
        set({
          workouts: withSet,
          rest: { endsAt, total: seconds },
        });
        if (pr) celebrate("pr");
        return pr;
      },

      linkWithNext: (exerciseId) => {
        set({
          workouts: get().workouts.map((w) => {
            if (w.finishedAt) return w;
            const current = (w.pairs ?? []).find((group) => group.includes(exerciseId) && group.length > 1);
            if (current) {
              return {
                ...w,
                pairs: (w.pairs ?? []).map((group) => group.filter((id) => id !== exerciseId)).filter((group) => group.length > 1),
              };
            }
            const index = w.exerciseIds.indexOf(exerciseId);
            const next = w.exerciseIds[index + 1];
            if (!next) return w;
            const kept = (w.pairs ?? []).map((group) => group.filter((id) => id !== exerciseId && id !== next)).filter((group) => group.length > 1);
            return { ...w, pairs: [...kept, [exerciseId, next]] };
          }),
        });
      },

      updateSet: (setId, patch) => {
        set({
          workouts: get().workouts.map((w) => ({
            ...w,
            sets: w.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
          })),
        });
      },

      removeSet: (setId) => {
        set({
          workouts: get().workouts.map((w) => ({
            ...w,
            sets: w.sets.filter((s) => s.id !== setId),
          })),
        });
      },

      setNotes: (notes) => {
        set({
          workouts: get().workouts.map((w) => (w.finishedAt ? w : { ...w, notes })),
        });
      },

      finishWorkout: () => {
        const active = get().workouts.find((w) => !w.finishedAt);
        if (!active) return;
        if (active.sets.length === 0) {
          set({
            workouts: get().workouts.filter((w) => w.id !== active.id),
            sessionOpen: false,
            rest: null,
            tab: "today",
          });
          return;
        }
        const finished = { ...active, finishedAt: Date.now() };
        const history = get().workouts.filter((w) => w.id !== active.id);
        set({
          workouts: get().workouts.map((w) => (w.id === active.id ? finished : w)),
          bumps: bumpsAfter(finished, history, get().profile.units, get().bumps ?? {}),
          sessionOpen: false,
          rest: null,
          tab: "today",
        });
        const doneCount = get().workouts.filter((w) => w.finishedAt).length;
        if (doneCount === 10 || doneCount === 25 || doneCount === 50 || doneCount === 100) celebrate("goal");
      },

      discardWorkout: () => {
        set({
          workouts: get().workouts.filter((w) => w.finishedAt),
          sessionOpen: false,
          rest: null,
        });
      },

      deleteWorkout: (id) => set({ workouts: get().workouts.filter((w) => w.id !== id) }),

      addExercise: (input) => {
        const name = input.name.trim();
        const id = uid("ex");
        if (!name) return "";
        const exercise: Exercise = {
          id,
          name,
          muscle: input.muscle.trim() || "Custom",
          pattern: input.pattern,
        };
        set({ exercises: [...get().exercises, exercise] });
        return id;
      },

      setProgram: (programId) => set({ programId }),

      addMeal: (meal) => {
        const before = macrosFor(get().meals, meal.date).protein;
        const target = get().targets.protein;
        set({ meals: [...get().meals, { ...meal, id: uid("meal") }] });
        const after = macrosFor(get().meals, meal.date).protein;
        if (target > 0 && before < target && after >= target) celebrate("goal");
      },

      removeMeal: (id) => set({ meals: get().meals.filter((m) => m.id !== id) }),

      saveBody: (entry) => {
        const rest = get().body.filter((b) => b.date !== entry.date);
        const empty =
          entry.weight == null &&
          entry.waist == null &&
          entry.chest == null &&
          entry.hips == null &&
          entry.arm == null;
        set({ body: empty ? rest : [...rest, entry] });
      },

      saveCheckin: (entry) => {
        const rest = get().checkins.filter((c) => c.date !== entry.date);
        const plans = shouldEase(entry) ? easeLift(get().plans, entry.date) : get().plans;
        set({ checkins: [...rest, entry], plans });
      },

      startRest: () => {
        const seconds = get().restSeconds;
        set({ rest: { endsAt: Date.now() + seconds * 1000, total: seconds } });
      },

      bumpRest: (extra) => {
        const rest = get().rest;
        const base = rest && rest.endsAt > Date.now() ? rest.endsAt : Date.now();
        const total = (rest?.total ?? get().restSeconds) + extra;
        set({ rest: { endsAt: base + extra * 1000, total } });
      },

      clearRest: () => set({ rest: null }),

      openComposer: (draft) => set({ composer: draft, tab: "move", sessionOpen: false }),
      clearComposer: () => set({ composer: null }),

      logActivity: (input) => {
        const state = get();
        if (input.distanceM <= 0 || input.movingSec <= 0) return [];
        const id = uid("act");
        const name = input.name.trim() || "Effort";
        const route = input.route ?? routeFromSeed(`${name}-${id}`);
        const activity = {
          id,
          date: dayKey(),
          sport: input.sport,
          name,
          distanceM: input.distanceM,
          movingSec: input.movingSec,
          elevM: Math.max(0, input.elevM),
          avgHr: input.avgHr,
          maxHr: input.maxHr ?? null,
          feel: input.feel,
          notes: input.notes.trim(),
          route,
          splits: buildSplits(input.distanceM, input.movingSec, input.elevM, id),
          gearId: input.gearId,
          kudos: 0,
          praised: false,
        };
        const hits = coveredSegments(activity, state.segments);
        const segments = state.segments.map((seg) => {
          const hit = hits.find((h) => h.id === seg.id);
          if (!hit) return seg;
          return { ...seg, efforts: seg.efforts + 1, bestSec: hit.better ? hit.sec : seg.bestSec };
        });
        const plans = input.planId
          ? state.plans.map((p) => (p.id === input.planId ? { ...p, done: true } : p))
          : state.plans;
        set({
          activities: [...state.activities, activity],
          gear: state.gear.map((g) =>
            g.id === input.gearId ? { ...g, distanceM: g.distanceM + activity.distanceM } : g,
          ),
          segments,
          plans,
          composer: null,
        });
        return hits.filter((h) => h.better).map((h) => h.name);
      },

      deleteActivity: (id) => {
        const activity = get().activities.find((a) => a.id === id);
        if (!activity) return;
        set({
          activities: get().activities.filter((a) => a.id !== id),
          gear: get().gear.map((g) =>
            g.id === activity.gearId ? { ...g, distanceM: Math.max(0, g.distanceM - activity.distanceM) } : g,
          ),
        });
      },

      togglePraise: (id) =>
        set({
          activities: get().activities.map((a) => {
            if (a.id !== id) return a;
            const praised = !a.praised;
            return { ...a, praised, kudos: Math.max(0, a.kudos + (praised ? 1 : -1)) };
          }),
        }),

      addGear: (input) => {
        const name = input.name.trim();
        if (!name) return;
        const gear: Gear = { id: uid("gear"), name, kind: input.kind, distanceM: 0, retired: false };
        set({ gear: [...get().gear, gear] });
      },

      retireGear: (id) =>
        set({
          gear: get().gear.map((g) => (g.id === id ? { ...g, retired: !g.retired } : g)),
        }),

      toggleClub: (id) =>
        set({
          clubs: get().clubs.map((c) =>
            c.id === id ? { ...c, joined: !c.joined, members: Math.max(1, c.members + (c.joined ? -1 : 1)) } : c,
          ),
        }),

      toggleChallenge: (id) =>
        set({
          challenges: get().challenges.map((c) => (c.id === id ? { ...c, joined: !c.joined } : c)),
        }),

      saveRouteFromActivity: (activityId) => {
        const activity = get().activities.find((a) => a.id === activityId);
        if (!activity) return false;
        if (get().routes.some((r) => r.name === activity.name && r.distanceM === activity.distanceM)) return false;
        set({
          routes: [
            ...get().routes,
            {
              id: uid("route"),
              name: activity.name,
              sport: activity.sport,
              distanceM: activity.distanceM,
              elevM: activity.elevM,
              area: "Saved from an effort",
              route: activity.route,
            },
          ],
        });
        return true;
      },

      addPlan: (item) => {
        const title = item.title.trim();
        if (!title) return;
        set({ plans: [...get().plans, { ...item, title, id: uid("plan"), done: false }] });
      },

      togglePlan: (id) =>
        set({
          plans: get().plans.map((p) => (p.id === id ? { ...p, done: !p.done } : p)),
        }),

      removePlan: (id) => set({ plans: get().plans.filter((p) => p.id !== id) }),

      easeNext: () => {
        const plans = easeLift(get().plans, dayKey());
        if (plans === get().plans) return false;
        set({ plans });
        return true;
      },

      undoEased: (id) => set({ plans: undoEase(get().plans, id) }),

      pullMissedForward: () => {
        const plans = pullMissed(get().plans, dayKey());
        if (plans !== get().plans) set({ plans });
      },

      addRace: (race) => {
        const name = race.name.trim();
        if (!name || !race.date) return;
        set({ races: [...get().races, { ...race, name, id: uid("race") }] });
      },

      removeRace: (id) => set({ races: get().races.filter((r) => r.id !== id) }),

      setWeekTargets: (patch) => set({ weekTargets: { ...get().weekTargets, ...patch } }),

      startBlock: () =>
        set({
          block: {
            id: uid("block"),
            name: "Base",
            phase: "base",
            start: dayKey(),
            weeks: 4,
            focus: "Easy miles and three lifts. Don’t add intensity yet.",
          },
        }),

      setBlock: (patch) => {
        const block = get().block;
        if (!block) return;
        const weeks = patch.weeks == null ? block.weeks : Math.max(1, Math.min(16, Math.round(patch.weeks)));
        set({ block: { ...block, ...patch, weeks } });
      },

      cyclePhase: () => {
        const block = get().block;
        if (!block) return;
        const i = PHASES.indexOf(block.phase as Phase);
        const phase = PHASES[(i + 1) % PHASES.length] ?? "base";
        set({ block: { ...block, phase } });
      },

      startExperiment: ({ question, outcome }) => {
        const text = question.trim().slice(0, 140);
        if (!text) return;
        if (outcome !== "readiness" && outcome !== "sleep" && outcome !== "soreness") return;
        const existing = get().experiments ?? [];
        if (existing.length >= 3) return;
        set({
          experiments: [...existing, { id: uid("exp"), question: text, outcome, start: dayKey(), days: 7 }],
        });
      },

      endExperiment: (id) => set({ experiments: (get().experiments ?? []).filter((exp) => exp.id !== id) }),

      startFresh: (profile) =>
        set({
          ...buildFresh(profile),
          tab: "today",
          sessionOpen: false,
          recordOpen: false,
          rest: null,
          composer: null,
        }),

      loadSample: () =>
        set({
          ...buildSample(new Date()),
          tab: "today",
          sessionOpen: false,
          recordOpen: false,
          rest: null,
          composer: null,
        }),

      shiftDates: (delta) => {
        if (!delta) return;
        const move = (date: string) => shiftDay(date, delta);
        const current = get();
        set({
          habitLogs: current.habitLogs.map((l) => ({ ...l, date: move(l.date) })),
          workouts: current.workouts.map((w) => ({ ...w, date: move(w.date) })),
          meals: current.meals.map((m) => ({ ...m, date: move(m.date) })),
          body: current.body.map((b) => ({ ...b, date: move(b.date) })),
          checkins: current.checkins.map((c) => ({ ...c, date: move(c.date) })),
          activities: current.activities.map((a) => ({ ...a, date: move(a.date) })),
          plans: current.plans.map((p) => ({ ...p, date: move(p.date) })),
          races: current.races.map((r) => ({ ...r, date: move(r.date) })),
          challenges: current.challenges.map((c) => ({ ...c, start: move(c.start), end: move(c.end) })),
          block: current.block ? { ...current.block, start: move(current.block.start) } : null,
          experiments: (current.experiments ?? []).map((exp) => ({ ...exp, start: move(exp.start) })),
        });
      },

      importData: (data) =>
        set({
          ...withDefaults(data),
          tab: "today",
          sessionOpen: false,
          recordOpen: false,
          rest: null,
          composer: null,
        }),
    }),
    {
      name: "ember-v1",
      skipHydration: true,
      partialize: (s) => ({
        tasks: s.tasks,
        routines: s.routines,
        dayPlans: s.dayPlans,
        companionName: s.companionName,
        taskLists: s.taskLists,
        focusHistory: s.focusHistory,
        usingSample: s.usingSample,
        profile: s.profile,
        targets: s.targets,
        weekTargets: s.weekTargets,
        restSeconds: s.restSeconds,
        habits: s.habits,
        habitLogs: s.habitLogs,
        exercises: s.exercises,
        programId: s.programId,
        workouts: s.workouts,
        meals: s.meals,
        body: s.body,
        checkins: s.checkins,
        activities: s.activities,
        gear: s.gear,
        segments: s.segments,
        clubs: s.clubs,
        challenges: s.challenges,
        routes: s.routes,
        races: s.races,
        block: s.block,
        plans: s.plans,
        experiments: s.experiments,
        bumps: s.bumps,
      }),
      merge: (persisted, current) => {
        const raw = (persisted ?? {}) as Partial<DataSlice>;
        if (raw.usingSample && !("activities" in (persisted as object))) {
          return {
            ...current,
            ...buildSample(bootDate()),
            tab: "today" as const,
            sessionOpen: false,
            recordOpen: false,
            rest: null,
            composer: null,
          };
        }
        if (!raw.profile) {
          return { ...current, tab: "today" as const, sessionOpen: false, recordOpen: false, rest: null, composer: null };
        }
        const next = withDefaults(raw);
        if (raw.usingSample && !("experiments" in (persisted as object))) {
          next.experiments = buildSample(bootDate()).experiments;
        }
        return {
          ...current,
          ...next,
          tab: "today" as const,
          sessionOpen: false,
          recordOpen: false,
          rest: null,
          composer: null,
        };
      },
    },
  ),
);
