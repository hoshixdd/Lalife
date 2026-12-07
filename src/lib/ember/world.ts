import { trimNum } from "./dates";
import { weekStart } from "./metrics";
import { shiftDay } from "./dates";
import type {
  Activity,
  Block,
  Challenge,
  Club,
  Phase,
  SavedRoute,
  Segment,
  Sport,
  Split,
  Unit,
  WeekTargets,
  Workout,
} from "./types";

export const SPORT_LABEL: Record<Sport, string> = {
  run: "Run",
  ride: "Ride",
  swim: "Swim",
  hike: "Hike",
  row: "Row",
  walk: "Walk",
};

export const PHASE_LABEL: Record<Phase, string> = {
  base: "Base",
  build: "Build",
  peak: "Peak",
  taper: "Taper",
  recover: "Recover",
};

export const PHASES: Phase[] = ["base", "build", "peak", "taper", "recover"];

export const FEEL_LABEL = ["", "Easy", "Smooth", "Steady", "Hard", "Buried"];

export const SESSION_LIBRARY: {
  id: string;
  sport: Sport;
  title: string;
  detail: string;
  distanceM: number;
  durationMin: number;
}[] = [
  { id: "easy", sport: "run", title: "Easy run", detail: "Conversational the whole way.", distanceM: 8000, durationMin: 48 },
  { id: "tempo", sport: "run", title: "Tempo", detail: "Twenty steady minutes inside a warm-up and a jog home.", distanceM: 10000, durationMin: 58 },
  { id: "strides", sport: "run", title: "Easy + strides", detail: "Six short strides at the end. Not a race.", distanceM: 7000, durationMin: 42 },
  { id: "long", sport: "run", title: "Long run", detail: "Even effort. Walk if the form slips.", distanceM: 16000, durationMin: 96 },
  { id: "ride", sport: "ride", title: "Endurance ride", detail: "Stay where you can talk.", distanceM: 40000, durationMin: 80 },
  { id: "swim", sport: "swim", title: "Aerobic swim", detail: "Steady hundreds, short rest.", distanceM: 1800, durationMin: 40 },
  { id: "hike", sport: "hike", title: "Hills hike", detail: "Time on your feet.", distanceM: 9000, durationMin: 110 },
];

export const DEFAULT_WEEK: WeekTargets = {
  runM: 32000,
  rideM: 40000,
  liftSessions: 3,
};

export const STARTER_SEGMENTS: Segment[] = [
  { id: "seg-river", name: "River flat", sport: "run", distanceM: 1000, bestSec: 0, efforts: 0 },
  { id: "seg-bridge", name: "Bridge climb", sport: "ride", distanceM: 800, bestSec: 0, efforts: 0 },
  { id: "seg-loop", name: "Park loop", sport: "run", distanceM: 5000, bestSec: 0, efforts: 0 },
];

export const STARTER_CLUBS: Club[] = [
  { id: "club-dawn", name: "Dawn Miles", sport: "run", members: 128, blurb: "Easy miles before the city is loud.", joined: false },
  { id: "club-iron", name: "Iron Room", sport: "all", members: 64, blurb: "Barbells three days, miles the rest.", joined: false },
  { id: "club-wheels", name: "Sunday Wheels", sport: "ride", members: 41, blurb: "Long rides. No hero starts.", joined: false },
];

export function routeFromSeed(seed: string, n = 26): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const pts: number[] = [];
  let x = 22;
  let y = 70;
  for (let i = 0; i < n; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const turn = (((h >>> 0) % 180) - 70) / 100;
    const step = 7 + ((h >>> 8) % 6);
    x = Math.max(6, Math.min(94, x + Math.cos(i * 0.55 + turn) * step * 0.42));
    y = Math.max(8, Math.min(90, y + Math.sin(i * 0.42 + turn) * step * 0.36));
    pts.push(Math.round(x), Math.round(y));
  }
  return pts;
}

export function nearbyRoutes(): SavedRoute[] {
  return [
    { id: "route-river", name: "River path", sport: "run", distanceM: 8200, elevM: 46, area: "East bank", route: routeFromSeed("river-path") },
    { id: "route-bridge", name: "Bridge out-and-back", sport: "run", distanceM: 12100, elevM: 128, area: "North span", route: routeFromSeed("bridge-out") },
    { id: "route-ridge", name: "Ridge loop", sport: "ride", distanceM: 36000, elevM: 410, area: "West hills", route: routeFromSeed("ridge-loop") },
    { id: "route-lake", name: "Lake shore", sport: "hike", distanceM: 9400, elevM: 220, area: "Reservoir", route: routeFromSeed("lake-shore") },
  ];
}

export function starterChallenges(today: string, joined: boolean): Challenge[] {
  return [
    {
      id: "ch-eighty",
      name: "Eighty kilometers",
      sport: "run",
      metric: "distance",
      target: 80000,
      start: shiftDay(today, -18),
      end: shiftDay(today, 12),
      joined,
    },
    {
      id: "ch-climb",
      name: "A thousand meters up",
      sport: "all",
      metric: "elev",
      target: 1000,
      start: shiftDay(today, -18),
      end: shiftDay(today, 20),
      joined: false,
    },
  ];
}

export function buildSplits(distanceM: number, movingSec: number, elevM: number, seed: string): Split[] {
  const chunks: number[] = [];
  let left = Math.max(0, distanceM);
  if (left < 1) return [];
  while (left > 30 && chunks.length < 60) {
    const take = Math.min(1000, left);
    chunks.push(take);
    left -= take;
  }
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const wobble = chunks.map(() => {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return 0.88 + ((h >>> 0) % 25) / 100;
  });
  const denom = chunks.reduce((sum, d, i) => sum + d * wobble[i]!, 0) || 1;
  const elevW = chunks.map(() => {
    h = Math.imul(h ^ (h >>> 11), 2246822519);
    return 8 + ((h >>> 0) % 90);
  });
  const elevDenom = elevW.reduce((a, b) => a + b, 0) || 1;
  return chunks.map((d, i) => ({
    label: d >= 980 ? String(i + 1) : trimNum(d / 1000),
    distanceM: Math.round(d),
    sec: Math.max(1, Math.round((movingSec * d * wobble[i]!) / denom)),
    elevM: Math.round((Math.max(0, elevM) * elevW[i]!) / elevDenom),
  }));
}

export function displayDistance(meters: number, units: Unit, sport: Sport): number {
  if (sport === "swim") return units === "lb" ? meters / 0.9144 : meters;
  return units === "lb" ? meters / 1609.344 : meters / 1000;
}

export function metersFrom(amount: number, units: Unit, sport: Sport): number {
  if (sport === "swim") return units === "lb" ? amount * 0.9144 : amount;
  return units === "lb" ? amount * 1609.344 : amount * 1000;
}

export function distanceUnit(units: Unit, sport: Sport): string {
  if (sport === "swim") return units === "lb" ? "yd" : "m";
  return units === "lb" ? "mi" : "km";
}

export function formatDistance(meters: number, units: Unit, sport: Sport): string {
  const n = displayDistance(meters, units, sport);
  const shown = n >= 100 ? Math.round(n).toLocaleString("en-US") : trimNum(n);
  return `${shown} ${distanceUnit(units, sport)}`;
}

export function formatElev(meters: number, units: Unit): string {
  const n = units === "lb" ? meters * 3.28084 : meters;
  return `${Math.round(n).toLocaleString("en-US")} ${units === "lb" ? "ft" : "m"}`;
}

export function formatPace(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0 || sec > 60 * 60) return "—";
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function formatHms(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "—";
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function effortLabel(activity: Activity, units: Unit): string {
  if (activity.distanceM <= 0 || activity.movingSec <= 0) return "—";
  if (activity.sport === "ride") {
    const hours = activity.movingSec / 3600;
    const dist = displayDistance(activity.distanceM, units, "ride");
    const unit = units === "lb" ? "mph" : "km/h";
    return `${trimNum(hours > 0 ? dist / hours : 0)} ${unit}`;
  }
  if (activity.sport === "swim") {
    const per = units === "lb" ? 91.44 : 100;
    const sec = activity.movingSec / (activity.distanceM / per);
    const unit = units === "lb" ? "100yd" : "100m";
    return `${formatPace(sec)} /${unit}`;
  }
  const per = units === "lb" ? 1609.344 : 1000;
  const sec = activity.movingSec / (activity.distanceM / per);
  const unit = units === "lb" ? "mi" : "km";
  return `${formatPace(sec)} /${unit}`;
}

export function parseClock(value: string): number | null {
  const t = value.trim();
  if (!t) return null;
  if (t.includes(":")) {
    const parts = t.split(":").map((p) => Number(p));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
    if (parts.length === 3) return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
    if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
    return null;
  }
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 60);
}

export function loadOfActivity(a: Activity): number {
  const min = a.movingSec / 60;
  const feel = a.feel > 0 ? a.feel : 3;
  const sportW =
    a.sport === "ride" ? 0.65 : a.sport === "hike" || a.sport === "walk" ? 0.7 : a.sport === "swim" || a.sport === "row" ? 1.05 : 1;
  return Math.round(min * sportW * (0.55 + feel / 5));
}

export function loadOfWorkout(w: Workout): number {
  if (!w.finishedAt) return 0;
  const min = Math.max(20, (w.finishedAt - w.startedAt) / 60000);
  return Math.round(min * 0.85);
}

export function inWeek(date: string, today: string): boolean {
  const start = weekStart(today);
  return date >= start && date <= shiftDay(start, 6);
}

export function weekActual(activities: Activity[], workouts: Workout[], today: string): WeekTargets {
  let runM = 0;
  let rideM = 0;
  let liftSessions = 0;
  for (const a of activities) {
    if (!inWeek(a.date, today)) continue;
    if (a.sport === "run" || a.sport === "hike" || a.sport === "walk") runM += a.distanceM;
    if (a.sport === "ride") rideM += a.distanceM;
  }
  for (const w of workouts) {
    if (w.finishedAt && w.sets.length > 0 && inWeek(w.date, today)) liftSessions += 1;
  }
  return { runM, rideM, liftSessions };
}

export function trainingShape(
  activities: Activity[],
  workouts: Workout[],
  today: string,
): { fitness: number; fatigue: number; form: number } {
  const loads = new Map<string, number>();
  const add = (date: string, n: number) => loads.set(date, (loads.get(date) ?? 0) + n);
  for (const a of activities) add(a.date, loadOfActivity(a));
  for (const w of workouts) if (w.finishedAt) add(w.date, loadOfWorkout(w));
  let sum42 = 0;
  let fatigue = 0;
  for (let i = 0; i < 42; i++) {
    const v = loads.get(shiftDay(today, -i)) ?? 0;
    sum42 += v;
    if (i < 7) fatigue += v;
  }
  const fitness = Math.round(sum42 / 6);
  return { fitness, fatigue, form: fitness - fatigue };
}

export function weeklyLoad(
  activities: Activity[],
  workouts: Workout[],
  today: string,
  weeks = 8,
): { week: string; load: number }[] {
  const start = shiftDay(weekStart(today), -(weeks - 1) * 7);
  const buckets = Array.from({ length: weeks }, (_, i) => ({ week: shiftDay(start, i * 7), load: 0 }));
  const put = (date: string, n: number) => {
    const bucket = buckets.find((b) => b.week === weekStart(date));
    if (bucket) bucket.load += n;
  };
  for (const a of activities) put(a.date, loadOfActivity(a));
  for (const w of workouts) if (w.finishedAt) put(w.date, loadOfWorkout(w));
  return buckets;
}

export function challengeValue(c: Challenge, activities: Activity[]): number {
  const rows = activities.filter((a) => a.date >= c.start && a.date <= c.end && (c.sport === "all" || a.sport === c.sport));
  if (c.metric === "sessions") return rows.length;
  if (c.metric === "elev") return rows.reduce((sum, a) => sum + a.elevM, 0);
  return rows.reduce((sum, a) => sum + a.distanceM, 0);
}

export function zoneOf(hr: number | null): number | null {
  if (hr == null || hr <= 0) return null;
  const pct = hr / 190;
  if (pct < 0.6) return 1;
  if (pct < 0.7) return 2;
  if (pct < 0.8) return 3;
  if (pct < 0.9) return 4;
  return 5;
}

export function fastestSplit(activity: Activity): { split: Split; secPerKm: number } | null {
  let best: { split: Split; secPerKm: number } | null = null;
  for (const split of activity.splits) {
    if (split.distanceM < 400) continue;
    const secPerKm = split.sec / (split.distanceM / 1000);
    if (!best || secPerKm < best.secPerKm) best = { split, secPerKm };
  }
  return best;
}

export function blockWeek(block: Block, today: string): number {
  const [ys, ms, ds] = block.start.split("-").map(Number);
  const [yt, mt, dt] = today.split("-").map(Number);
  const start = Date.UTC(ys || 1970, (ms || 1) - 1, ds || 1);
  const now = Date.UTC(yt || 1970, (mt || 1) - 1, dt || 1);
  const weeks = Math.floor((now - start) / (7 * 86400000)) + 1;
  if (weeks < 1) return 0;
  return Math.min(block.weeks, weeks);
}

export function monthCells(anchor: string): (string | null)[] {
  const [y, m] = anchor.split("-").map(Number);
  const year = y || 1970;
  const month = (m || 1) - 1;
  const first = new Date(year, month, 1, 12);
  const pad = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: pad }, () => null);
  for (let day = 1; day <= count; day++) {
    const dt = new Date(year, month, day, 12);
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    cells.push(`${dt.getFullYear()}-${mm}-${dd}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const dt = new Date(y || 1970, (m || 1) - 1 + delta, 1, 12);
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  return `${dt.getFullYear()}-${mm}-01`;
}

export function coveredSegments(activity: Pick<Activity, "sport" | "distanceM" | "movingSec">, segments: Segment[]) {
  if (activity.distanceM <= 0 || activity.movingSec <= 0) return [];
  const hits: { id: string; name: string; sec: number; better: boolean }[] = [];
  for (const seg of segments) {
    if (seg.sport !== activity.sport) continue;
    if (activity.distanceM < seg.distanceM * 0.98) continue;
    const sec = Math.round((activity.movingSec / activity.distanceM) * seg.distanceM);
    hits.push({ id: seg.id, name: seg.name, sec, better: seg.bestSec === 0 || sec < seg.bestSec });
  }
  return hits;
}
