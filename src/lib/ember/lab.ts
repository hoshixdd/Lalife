import { shiftDay } from "./dates";
import { macrosFor, prBoard, readiness, weeklyVolume } from "./metrics";
import type { Activity, BodyEntry, CheckIn, Exercise, Gear, Habit, HabitLog, Meal, Sport, Targets, Unit, Workout } from "./types";
import { formatHms, loadOfActivity, loadOfWorkout, trainingShape, zoneOf } from "./world";

export type LabInput = {
  today: string;
  units: Unit;
  activities: Activity[];
  workouts: Workout[];
  exercises: Exercise[];
  meals: Meal[];
  checkins: CheckIn[];
  body: BodyEntry[];
  targets: Targets;
  gear?: Gear[];
  habits?: Habit[];
  habitLogs?: HabitLog[];
};

export type FormulaGap = {
  name: string;
  weight: number;
  reps: number;
  epley: number;
  brzycki: number;
  lombardi: number;
  oconner: number;
};

export type CriticalFit = {
  cs: number;
  dPrime: number;
  shortName: string;
  longName: string;
  trusted: boolean;
};

export type LabReport = {
  acute: number;
  chronic: number;
  acwr: number | null;
  monotony: number | null;
  strain: number | null;
  cv: number | null;
  daily: number[];
  ramp: number | null;
  prevAcute: number;
  runAcwr: number | null;
  edwards7: number;
  edwards28: number;
  srpe7: number;
  restDays7: number;
  easyMin: number;
  midMin: number;
  hardMin: number;
  easyPct: number | null;
  zones: number[];
  sportMin: { sport: Sport; min: number }[];
  longShare: number | null;
  longestM: number;
  weekRunM: number;
  prediction: { name: string; distanceM: number; sec: number; halfSec: number; tenSec: number; easy: boolean } | null;
  vdot: number | null;
  paces: { easy: number; marathon: number; threshold: number; interval: number } | null;
  critical: CriticalFit | null;
  fade: number | null;
  fadeN: number;
  evenness: { name: string; cv: number } | null;
  elevPerKm: number | null;
  shoeName: string | null;
  shoeM: number | null;
  lifts: { name: string; e1rm: number; ratio: number | null }[];
  gap: FormulaGap | null;
  volumeNow: number;
  volumePrev: number;
  volumeDelta: number | null;
  patterns: { push: number; pull: number; legs: number };
  sets: { push: number; pull: number; legs: number; core: number; hard: number };
  meanIntensity: number | null;
  relative: { squat: number | null; bench: number | null; deadlift: number | null };
  proteinDays: number;
  proteinPerKg: number | null;
  mealsHit: number;
  mealsN: number;
  mealGrams: number;
  kcalHit: number;
  kcalDays: number;
  kcalAvg: number | null;
  sleepAvg: number | null;
  sleepDebt: number | null;
  sleepSd: number | null;
  readinessAvg: number | null;
  sleepLoadR: number | null;
  sleepLoadN: number;
  weightSlope: number | null;
  habitRate: number | null;
  weekZ: number | null;
  trained28: number;
  sessionsPerWeek: number;
  fitness: number;
  fatigue: number;
  form: number;
};

function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((s, n) => s + n, 0) / xs.length;
}

function sampleSd(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const v = xs.reduce((s, n) => s + (n - m) ** 2, 0) / (xs.length - 1);
  return Math.sqrt(v);
}

function pearson(xs: number[], ys: number[]): number | null {
  if (xs.length < 5 || xs.length !== ys.length) return null;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < xs.length; i++) {
    const a = xs[i]! - mx;
    const b = ys[i]! - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx < 1e-6 || dy < 1e-6) return null;
  return num / Math.sqrt(dx * dy);
}

function slopePerWeek(xs: number[], ys: number[]): number | null {
  if (xs.length < 3 || xs.length !== ys.length) return null;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i]! - mx;
    num += dx * (ys[i]! - my);
    den += dx * dx;
  }
  if (den < 1) return null;
  return (num / den) * 7;
}

function dayLoad(activities: Activity[], workouts: Workout[], date: string): number {
  let n = 0;
  for (const a of activities) if (a.date === date) n += loadOfActivity(a);
  for (const w of workouts) if (w.date === date && w.finishedAt) n += loadOfWorkout(w);
  return n;
}

export function riegelTime(sec: number, fromM: number, toM: number): number {
  if (fromM <= 0 || toM <= 0 || sec <= 0) return 0;
  return Math.round(sec * (toM / fromM) ** 1.06);
}

/** Daniels & Gilbert: oxygen cost of running, then the fraction of VO2max a maximal effort of that duration uses. */
export function vdotOf(distanceM: number, sec: number): number | null {
  if (distanceM < 1500 || sec < 180) return null;
  const t = sec / 60;
  const v = distanceM / t;
  const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
  const pct = 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
  if (vo2 <= 0 || pct < 0.5) return null;
  return vo2 / pct;
}

/** Velocity at a fraction of VDOT, returned as seconds per kilometer. Fractions are the lab’s single-point stand-ins for Daniels’ printed bands. */
export function paceSeconds(vdot: number, fraction: number): number | null {
  if (vdot <= 0 || fraction <= 0) return null;
  const vo2 = vdot * fraction;
  const a = 0.000104;
  const b = 0.182258;
  const c = -4.6 - vo2;
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return null;
  const metersPerMin = (-b + Math.sqrt(disc)) / (2 * a);
  if (metersPerMin <= 0) return null;
  return 60000 / metersPerMin;
}

export function brzycki(weight: number, reps: number): number | null {
  if (weight <= 0 || reps < 1 || reps > 10) return null;
  return Math.round(weight * (36 / (37 - reps)));
}

export function lombardi(weight: number, reps: number): number | null {
  if (weight <= 0 || reps < 1 || reps > 10) return null;
  return Math.round(weight * reps ** 0.1);
}

export function oconner(weight: number, reps: number): number | null {
  if (weight <= 0 || reps < 1 || reps > 10) return null;
  return Math.round(weight * (1 + reps / 40));
}

function inWindow(date: string, start: string, today: string): boolean {
  return date >= start && date <= today;
}

function criticalOf(activities: Activity[]): CriticalFit | null {
  const runs = activities.filter((a) => a.sport === "run" && a.distanceM >= 1000 && a.movingSec >= 180);
  if (runs.length < 2) return null;
  const long = [...runs].sort((a, b) => b.movingSec - a.movingSec)[0];
  if (!long) return null;
  const short = runs
    .filter((a) => a.id !== long.id && long.movingSec - a.movingSec >= 600)
    .sort((a, b) => a.movingSec / a.distanceM - b.movingSec / b.distanceM)[0];
  if (!short) return null;
  const cs = (long.distanceM - short.distanceM) / (long.movingSec - short.movingSec);
  const dPrime = short.distanceM - cs * short.movingSec;
  if (!Number.isFinite(cs) || !Number.isFinite(dPrime)) return null;
  const trusted = cs > 1.5 && cs < 7 && dPrime >= 40 && dPrime <= 350;
  return { cs, dPrime, shortName: short.name, longName: long.name, trusted };
}

function fadeOf(activity: Activity): number | null {
  const splits = activity.splits.filter((s) => s.distanceM >= 200 && s.sec > 0);
  if (splits.length < 4) return null;
  const mid = Math.floor(splits.length / 2);
  const half = (rows: typeof splits) => {
    const dist = rows.reduce((s, r) => s + r.distanceM, 0);
    const sec = rows.reduce((s, r) => s + r.sec, 0);
    return dist > 0 ? sec / dist : 0;
  };
  const first = half(splits.slice(0, mid));
  const second = half(splits.slice(mid));
  if (first <= 0 || second <= 0) return null;
  return (second - first) / first;
}

export function buildLab(input: LabInput): LabReport {
  const { today, activities, workouts, exercises, meals, checkins, body, targets } = input;
  const loads = new Map<string, number>();
  const daily: number[] = [];
  for (let i = 27; i >= 0; i--) {
    const date = shiftDay(today, -i);
    const n = dayLoad(activities, workouts, date);
    loads.set(date, n);
    if (i < 7) daily.push(n);
  }
  const sum = (from: number, to: number) => {
    let t = 0;
    for (let i = from; i <= to; i++) t += loads.get(shiftDay(today, -i)) ?? 0;
    return t;
  };
  const acute = sum(0, 6);
  const prevAcute = sum(7, 13);
  const chronic = sum(0, 27) / 4;
  const acwr = chronic >= 20 ? acute / chronic : null;
  const ramp = prevAcute >= 20 ? (acute - prevAcute) / prevAcute : null;
  const sd = sampleSd(daily);
  const avg = mean(daily);
  const monotony = sd >= 0.5 && avg > 0 ? avg / sd : null;
  const strain = monotony == null ? null : Math.round(acute * monotony);
  const cv = avg > 0 && sd > 0 ? sd / avg : null;
  const restDays7 = daily.filter((n) => n === 0).length;

  const since28 = shiftDay(today, -27);
  const since7 = shiftDay(today, -6);
  let easyMin = 0;
  let midMin = 0;
  let hardMin = 0;
  const zones = [0, 0, 0, 0, 0];
  const sportMap = new Map<Sport, number>();
  let edwards7 = 0;
  let edwards28 = 0;
  let srpe7 = 0;
  let run7 = 0;
  let run28 = 0;
  let footM = 0;
  let footElev = 0;
  const fades: number[] = [];
  let evenness: LabReport["evenness"] = null;
  let evenSplits = 0;

  for (const a of activities) {
    if (!inWindow(a.date, since28, today)) continue;
    const min = a.movingSec / 60;
    sportMap.set(a.sport, (sportMap.get(a.sport) ?? 0) + min);
    const zone = zoneOf(a.avgHr);
    const hard = a.feel >= 4 || (zone != null && zone >= 4);
    const easy = a.feel <= 2 && (zone == null || zone <= 2);
    if (hard) hardMin += min;
    else if (easy) easyMin += min;
    else midMin += min;
    if (zone != null) {
      zones[zone - 1] = (zones[zone - 1] ?? 0) + 1;
      edwards28 += min * zone;
      if (a.date >= since7) edwards7 += min * zone;
    }
    if (a.date >= since7) srpe7 += min * (Math.min(5, Math.max(1, a.feel)) * 2);
    if (a.sport === "run") {
      run28 += a.distanceM;
      if (a.date >= since7) run7 += a.distanceM;
    }
    if (a.sport === "run" || a.sport === "hike") {
      footM += a.distanceM;
      footElev += a.elevM;
    }
    if (a.sport === "run") {
      const fade = fadeOf(a);
      if (fade != null) fades.push(fade);
      const paces = a.splits.filter((s) => s.distanceM >= 800 && s.sec > 0).map((s) => s.sec / (s.distanceM / 1000));
      if (paces.length > evenSplits) {
        const cvPace = mean(paces) > 0 ? sampleSd(paces) / mean(paces) : 0;
        if (paces.length >= 4 && cvPace > 0) {
          evenness = { name: a.name, cv: cvPace };
          evenSplits = paces.length;
        }
      }
    }
  }

  const allMin = easyMin + midMin + hardMin;
  const easyPct = allMin >= 20 ? easyMin / allMin : null;
  const sportMin = [...sportMap.entries()]
    .map(([sport, min]) => ({ sport, min: Math.round(min) }))
    .filter((row) => row.min > 0)
    .sort((a, b) => b.min - a.min);
  const runAcwr = run28 >= 5000 ? run7 / (run28 / 4) : null;
  const elevPerKm = footM >= 5000 ? footElev / (footM / 1000) : null;

  let weekRunM = 0;
  let longestM = 0;
  for (const a of activities) {
    if (a.sport !== "run" || !inWindow(a.date, since7, today)) continue;
    weekRunM += a.distanceM;
    if (a.distanceM > longestM) longestM = a.distanceM;
  }
  const longShare = weekRunM >= 1000 ? longestM / weekRunM : null;

  const candidates = activities.filter((a) => a.sport === "run" && a.distanceM >= 5000 && a.movingSec > 60);
  const source = candidates.sort((a, b) => a.movingSec / a.distanceM - b.movingSec / b.distanceM)[0];
  const prediction = source
    ? {
        name: source.name,
        distanceM: source.distanceM,
        sec: source.movingSec,
        halfSec: riegelTime(source.movingSec, source.distanceM, 21097),
        tenSec: riegelTime(source.movingSec, source.distanceM, 10000),
        easy: source.feel <= 2,
      }
    : null;
  const vdot = source ? vdotOf(source.distanceM, source.movingSec) : null;
  const paces =
    vdot == null
      ? null
      : {
          easy: paceSeconds(vdot, 0.7) ?? 0,
          marathon: paceSeconds(vdot, 0.8) ?? 0,
          threshold: paceSeconds(vdot, 0.88) ?? 0,
          interval: paceSeconds(vdot, 0.98) ?? 0,
        };

  const shoes = (input.gear ?? []).filter((g) => g.kind === "shoes" && !g.retired).sort((a, b) => b.distanceM - a.distanceM);
  const shoe = shoes[0];

  const board = prBoard(workouts, exercises);
  const latestWeight = [...body].filter((b) => b.weight != null && b.weight > 0).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.weight ?? null;
  const ratioOf = (id: string): number | null => {
    const row = board.find((r) => r.exercise.id === id && r.e1rm != null && r.e1rm > 0);
    if (!row?.e1rm || !latestWeight) return null;
    return row.e1rm / latestWeight;
  };
  const lifts = board
    .filter((row) => row.e1rm != null && row.e1rm > 0)
    .slice(0, 4)
    .map((row) => ({
      name: row.exercise.name,
      e1rm: row.e1rm as number,
      ratio: latestWeight ? (row.e1rm as number) / latestWeight : null,
    }));

  const top = board.find((row) => row.e1rm != null && row.set.weight > 0 && row.set.reps >= 1 && row.set.reps <= 10);
  const gap =
    top && top.e1rm
      ? {
          name: top.exercise.name,
          weight: top.set.weight,
          reps: top.set.reps,
          epley: top.e1rm,
          brzycki: brzycki(top.set.weight, top.set.reps) ?? top.e1rm,
          lombardi: lombardi(top.set.weight, top.set.reps) ?? top.e1rm,
          oconner: oconner(top.set.weight, top.set.reps) ?? top.e1rm,
        }
      : null;

  const weeks = weeklyVolume(workouts, today, 2);
  const volumePrev = weeks[0]?.volume ?? 0;
  const volumeNow = weeks[1]?.volume ?? 0;
  const volumeDelta = volumePrev > 0 ? (volumeNow - volumePrev) / volumePrev : null;

  const patternOf = new Map(exercises.map((e) => [e.id, e.pattern]));
  const e1Of = new Map(board.filter((r) => r.e1rm != null && r.e1rm > 0).map((r) => [r.exercise.id, r.e1rm as number]));
  const patterns = { push: 0, pull: 0, legs: 0 };
  const sets = { push: 0, pull: 0, legs: 0, core: 0, hard: 0 };
  let intensitySum = 0;
  let intensityN = 0;
  for (const w of workouts) {
    if (!w.finishedAt || w.date < since28) continue;
    const recent = w.date >= since7;
    for (const set of w.sets) {
      const pattern = patternOf.get(set.exerciseId);
      const vol = set.weight * set.reps;
      if (pattern === "push") patterns.push += vol;
      else if (pattern === "pull") patterns.pull += vol;
      else if (pattern === "legs") patterns.legs += vol;
      if (!recent || set.weight <= 0 || set.reps <= 0) continue;
      if (pattern === "push") sets.push += 1;
      else if (pattern === "pull") sets.pull += 1;
      else if (pattern === "legs") sets.legs += 1;
      else if (pattern === "core") sets.core += 1;
      if (set.reps <= 8) sets.hard += 1;
      const est = e1Of.get(set.exerciseId);
      if (est) {
        intensitySum += set.weight / est;
        intensityN += 1;
      }
    }
  }

  let proteinDays = 0;
  let kcalHit = 0;
  let kcalDays = 0;
  let kcalSum = 0;
  for (let i = 0; i < 7; i++) {
    const date = shiftDay(today, -i);
    const macros = macrosFor(meals, date);
    if (macros.protein >= targets.protein && targets.protein > 0) proteinDays += 1;
    if (macros.kcal > 0) {
      kcalDays += 1;
      kcalSum += macros.kcal;
      if (targets.kcal > 0 && Math.abs(macros.kcal - targets.kcal) / targets.kcal <= 0.1) kcalHit += 1;
    }
  }

  const kg = latestWeight == null ? null : input.units === "kg" ? latestWeight : latestWeight / 2.2046226218;
  const proteinPerKg = kg && kg > 0 ? targets.protein / kg : null;
  const weekMeals = meals.filter((m) => inWindow(m.date, since7, today));
  const mealGrams = kg && kg > 0 ? 0.3 * kg : 25;
  const mealsHit = weekMeals.filter((m) => m.protein >= mealGrams).length;

  const recentChecks = checkins.filter((c) => inWindow(c.date, since7, today));
  const sleepAvg = recentChecks.length ? mean(recentChecks.map((c) => c.sleep)) : null;
  const sleepDebt = recentChecks.length ? recentChecks.reduce((s, c) => s + (8 - c.sleep), 0) : null;
  const sleepSd = recentChecks.length >= 3 ? sampleSd(recentChecks.map((c) => c.sleep)) : null;
  const readinessAvg = recentChecks.length ? mean(recentChecks.map((c) => readiness(c))) : null;

  const sleepX: number[] = [];
  const loadY: number[] = [];
  for (const c of checkins) {
    if (c.date < shiftDay(today, -28) || c.date >= today) continue;
    sleepX.push(c.sleep);
    loadY.push(dayLoad(activities, workouts, shiftDay(c.date, 1)));
  }
  const sleepLoadR = pearson(sleepX, loadY);

  const weighed = body
    .filter((b) => b.weight != null && b.weight > 0 && b.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-8);
  const weightSlope =
    weighed.length >= 3
      ? slopePerWeek(
          weighed.map((b) => {
            const [y, m, d] = b.date.split("-").map(Number);
            return Math.round(Date.UTC(y || 1970, (m || 1) - 1, d || 1) / 86400000);
          }),
          weighed.map((b) => b.weight as number),
        )
      : null;

  const habits = input.habits ?? [];
  const logs = input.habitLogs ?? [];
  let habitRate: number | null = null;
  if (habits.length > 0) {
    let hit = 0;
    let possible = 0;
    for (let i = 0; i < 7; i++) {
      const date = shiftDay(today, -i);
      for (const habit of habits) {
        possible += 1;
        const log = logs.find((l) => l.habitId === habit.id && l.date === date);
        if (log && log.value >= habit.target) hit += 1;
      }
    }
    habitRate = possible > 0 ? hit / possible : null;
  }

  const weekLoads: number[] = [];
  for (let w = 0; w < 6; w++) {
    let t = 0;
    for (let d = 0; d < 7; d++) t += loads.get(shiftDay(today, -(w * 7 + d))) ?? 0;
    weekLoads.push(t);
  }
  const older = weekLoads.slice(1);
  const olderSd = sampleSd(older);
  const weekZ = olderSd >= 5 ? (weekLoads[0]! - mean(older)) / olderSd : null;

  const trained = new Set<string>();
  for (const a of activities) if (inWindow(a.date, since28, today)) trained.add(a.date);
  for (const w of workouts) if (w.finishedAt && w.sets.length > 0 && inWindow(w.date, since28, today)) trained.add(w.date);

  const shape = trainingShape(activities, workouts, today);
  const fade = fades.length ? mean(fades) : null;

  return {
    acute,
    chronic: Math.round(chronic),
    acwr,
    monotony,
    strain,
    cv,
    daily,
    ramp,
    prevAcute: Math.round(prevAcute),
    runAcwr,
    edwards7: Math.round(edwards7),
    edwards28: Math.round(edwards28),
    srpe7: Math.round(srpe7),
    restDays7,
    easyMin: Math.round(easyMin),
    midMin: Math.round(midMin),
    hardMin: Math.round(hardMin),
    easyPct,
    zones,
    sportMin,
    longShare,
    longestM,
    weekRunM,
    prediction,
    vdot,
    paces,
    critical: criticalOf(activities),
    fade,
    fadeN: fades.length,
    evenness,
    elevPerKm,
    shoeName: shoe?.name ?? null,
    shoeM: shoe?.distanceM ?? null,
    lifts,
    gap,
    volumeNow,
    volumePrev,
    volumeDelta,
    patterns,
    sets,
    meanIntensity: intensityN >= 3 ? intensitySum / intensityN : null,
    relative: { squat: ratioOf("squat"), bench: ratioOf("bench"), deadlift: ratioOf("deadlift") },
    proteinDays,
    proteinPerKg,
    mealsHit,
    mealsN: weekMeals.length,
    mealGrams,
    kcalHit,
    kcalDays,
    kcalAvg: kcalDays ? kcalSum / kcalDays : null,
    sleepAvg,
    sleepDebt,
    sleepSd,
    readinessAvg,
    sleepLoadR,
    sleepLoadN: sleepX.length,
    weightSlope,
    habitRate,
    weekZ,
    trained28: trained.size,
    sessionsPerWeek: trained.size / 4,
    fitness: shape.fitness,
    fatigue: shape.fatigue,
    form: shape.form,
  };
}

export function acwrBand(acwr: number | null): string {
  if (acwr == null) return "Not enough chronic load yet. Four quieter weeks make the ratio meaningful.";
  if (acwr < 0.8) return "Under 0.8. The last week was light against the month. Useful in a taper, empty if you meant to build.";
  if (acwr <= 1.3) return "Inside 0.8–1.3, the band Gabbett popularized. It is a flag, not a law.";
  if (acwr <= 1.5) return "Above 1.3. The week stepped up. One step is a build. Stacked steps are how weeks go sour.";
  return "Above 1.5. A spike against the month. The papers that sold this cutoff are disputed. The jump itself is still real.";
}

export function briefingOf(lab: LabReport, note: string): string {
  const lines = [
    note,
    `Acute 7-day load ${lab.acute}. Previous 7 days ${lab.prevAcute}. Ramp ${lab.ramp == null ? "n/a" : Math.round(lab.ramp * 100) + "%"}. Chronic 28-day weekly average ${lab.chronic}. ACWR ${lab.acwr == null ? "n/a" : lab.acwr.toFixed(2)}. Run-distance ACWR ${lab.runAcwr == null ? "n/a" : lab.runAcwr.toFixed(2)}.`,
    `Monotony ${lab.monotony == null ? "undefined" : lab.monotony.toFixed(2)}. Strain ${lab.strain ?? "n/a"}. CV ${lab.cv == null ? "n/a" : lab.cv.toFixed(2)}. Rest days in the 7: ${lab.restDays7}.`,
    `Banister-style fitness ${lab.fitness}, fatigue ${lab.fatigue}, form ${lab.form}.`,
    `Edwards TRIMP (minutes × zone of the average HR, not a stream) 7-day ${lab.edwards7}, 28-day ${lab.edwards28}. Session-RPE on efforts only, feel×2 as the RPE: ${lab.srpe7}.`,
    `Last 28 days moving minutes: easy ${lab.easyMin}, middle ${lab.midMin}, hard ${lab.hardMin}. Easy share ${lab.easyPct == null ? "n/a" : Math.round(lab.easyPct * 100) + "%"}.`,
    `Efforts by average-HR zone: ${lab.zones.join(", ")}. Sport minutes: ${lab.sportMin.map((s) => `${s.sport} ${s.min}`).join(", ") || "none"}.`,
    `Longest-run share ${lab.longShare == null ? "n/a" : Math.round(lab.longShare * 100) + "%"}. Mean positive-split fade ${lab.fade == null ? "n/a" : Math.round(lab.fade * 100) + "%"} on ${lab.fadeN} runs. Split-pace CV ${lab.evenness ? lab.evenness.cv.toFixed(2) + " (" + lab.evenness.name + ")" : "n/a"}. Climb ${lab.elevPerKm == null ? "n/a" : lab.elevPerKm.toFixed(1) + " m/km"}.`,
    lab.prediction
      ? `Fastest run ≥5 km: ${lab.prediction.name}, ${formatHms(lab.prediction.sec)} for ${Math.round(lab.prediction.distanceM)} m. Riegel half ${formatHms(lab.prediction.halfSec)}, 10k ${formatHms(lab.prediction.tenSec)}. VDOT ${lab.vdot == null ? "n/a" : lab.vdot.toFixed(1)}. Source felt easy: ${lab.prediction.easy ? "yes" : "no"}.`
      : "No run of 5 km or more to predict from.",
    lab.critical
      ? `Critical speed ${lab.critical.cs.toFixed(2)} m/s, D′ ${Math.round(lab.critical.dPrime)} m, from "${lab.critical.shortName}" and "${lab.critical.longName}". Trusted: ${lab.critical.trusted ? "yes" : "no — D′ outside 40–350 m or the speeds are not a maximal pair"}.`
      : "Critical speed: not enough of a gap between two runs.",
    lab.paces
      ? `Single-point paces from VDOT, sec/km: easy@70% ${Math.round(lab.paces.easy)}, marathon@80% ${Math.round(lab.paces.marathon)}, threshold@88% ${Math.round(lab.paces.threshold)}, interval@98% ${Math.round(lab.paces.interval)}.`
      : "No VDOT paces.",
    `Lift volume this week ${Math.round(lab.volumeNow)} vs last week ${Math.round(lab.volumePrev)}. Change ${lab.volumeDelta == null ? "n/a" : Math.round(lab.volumeDelta * 100) + "%"}.`,
    `28-day volume push ${Math.round(lab.patterns.push)}, pull ${Math.round(lab.patterns.pull)}, legs ${Math.round(lab.patterns.legs)}.`,
    `Sets in 7 days: push ${lab.sets.push}, pull ${lab.sets.pull}, legs ${lab.sets.legs}, core ${lab.sets.core}, sets of 8 reps or fewer ${lab.sets.hard}. Mean bar weight / e1RM ${lab.meanIntensity == null ? "n/a" : Math.round(lab.meanIntensity * 100) + "%"}.`,
    lab.gap
      ? `Same set ${lab.gap.name} ${lab.gap.weight}×${lab.gap.reps}: Epley ${lab.gap.epley}, Brzycki ${lab.gap.brzycki}, Lombardi ${lab.gap.lombardi}, O’Conner ${lab.gap.oconner}.`
      : "No loaded 1–10 rep set to compare formulas on.",
    `Relative e1RM / body mass: squat ${fmtRatio(lab.relative.squat)}, bench ${fmtRatio(lab.relative.bench)}, deadlift ${fmtRatio(lab.relative.deadlift)}.`,
    lab.lifts.length ? `Estimated 1RMs: ${lab.lifts.map((l) => `${l.name} ${l.e1rm}`).join("; ")}.` : "No estimated 1RMs yet.",
    `Protein target hit ${lab.proteinDays}/7. Target g/kg ${lab.proteinPerKg == null ? "n/a" : lab.proteinPerKg.toFixed(2)}. Meals at ≥${Math.round(lab.mealGrams)} g protein: ${lab.mealsHit}/${lab.mealsN}.`,
    `Logged days within 10% of the calorie target: ${lab.kcalHit}/${lab.kcalDays}. Mean logged kcal ${lab.kcalAvg == null ? "n/a" : Math.round(lab.kcalAvg)}.`,
    `Sleep average ${lab.sleepAvg == null ? "n/a" : lab.sleepAvg.toFixed(1)} h. SD ${lab.sleepSd == null ? "n/a" : lab.sleepSd.toFixed(2)}. Debt vs 8 h ${lab.sleepDebt == null ? "n/a" : lab.sleepDebt.toFixed(1)}. Readiness ${lab.readinessAvg == null ? "n/a" : Math.round(lab.readinessAvg)}.`,
    `Pearson r, sleep vs next-day load, n=${lab.sleepLoadN}: ${lab.sleepLoadR == null ? "n/a" : lab.sleepLoadR.toFixed(2)}.`,
    `Scale slope ${lab.weightSlope == null ? "n/a" : lab.weightSlope.toFixed(2)} per week. Habit slots hit ${lab.habitRate == null ? "n/a" : Math.round(lab.habitRate * 100) + "%"}.`,
    `Week load z vs prior 5: ${lab.weekZ == null ? "n/a" : lab.weekZ.toFixed(2)}. Days with a session in 28: ${lab.trained28} (${lab.sessionsPerWeek.toFixed(1)} / week).`,
    lab.shoeName ? `Most-used shoes: ${lab.shoeName}, ${Math.round((lab.shoeM ?? 0) / 1000)} km. A shop rule of thumb is about 500 mi / 800 km, and it is a rule of thumb.` : "No active shoes logged.",
  ];
  return lines.join("\n");
}

function fmtRatio(n: number | null): string {
  return n == null ? "n/a" : n.toFixed(2) + "×";
}
