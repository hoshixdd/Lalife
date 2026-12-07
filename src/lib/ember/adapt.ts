import { shiftDay } from "./dates";
import { readiness } from "./metrics";
import type { CheckIn, PlanItem, Unit, Workout } from "./types";

export function plateLine(target: number, units: Unit): string {
  if (!Number.isFinite(target) || target <= 0) return "";
  const bar = units === "kg" ? 20 : 45;
  const plates = units === "kg" ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 25, 10, 5, 2.5];
  if (target <= bar + 0.2) return `Bar only, ${bar} ${units}`;
  let side = (target - bar) / 2;
  if (side <= 0) return "Lighter than the bar";
  const used: string[] = [];
  for (const plate of plates) {
    let count = 0;
    while (side + 0.05 >= plate) {
      side -= plate;
      count += 1;
      if (count > 8) break;
    }
    if (count > 0) used.push(count > 1 ? `${count}×${plate}` : String(plate));
  }
  const leftover = Math.round(side * 10) / 10;
  const extra = leftover >= 0.2 ? ` and ${leftover} more` : "";
  return used.length ? `Each side: ${used.join(", ")}${extra}` : "No even plates for that";
}

export function shouldEase(entry: CheckIn): boolean {
  return readiness(entry) < 55 || entry.soreness >= 4;
}

export function easeLift(plans: PlanItem[], today: string): PlanItem[] {
  const idx = plans.findIndex((p) => p.date >= today && p.kind === "lift" && !p.done && !p.eased);
  if (idx < 0) return plans;
  const item = plans[idx]!;
  const next = plans.slice();
  next[idx] = {
    ...item,
    kind: "endurance",
    sport: "walk",
    title: "Easy walk",
    detail: "Recovery asked for less. Thirty easy minutes, then stop.",
    templateId: null,
    distanceM: 4000,
    durationMin: 30,
    eased: true,
    hold: {
      kind: item.kind,
      title: item.title,
      detail: item.detail,
      sport: item.sport,
      templateId: item.templateId,
      distanceM: item.distanceM,
      durationMin: item.durationMin,
    },
  };
  return next;
}

export function undoEase(plans: PlanItem[], id: string): PlanItem[] {
  return plans.map((item) => {
    if (item.id !== id || !item.hold) return item;
    return { ...item, ...item.hold, eased: false, hold: null };
  });
}

export function pullMissed(plans: PlanItem[], today: string): PlanItem[] {
  const yesterday = shiftDay(today, -1);
  const missed = plans.find((p) => p.date === yesterday && p.kind === "lift" && !p.done && !p.short);
  if (!missed) return plans;
  if (plans.some((p) => p.date === today && p.kind === "lift" && !p.done)) return plans;
  return plans.map((item) =>
    item.id === missed.id
      ? {
          ...item,
          date: today,
          short: true,
          title: item.title.includes("short") ? item.title : `${item.title}, short`,
          detail: `Missed yesterday. Stop one set early. ${item.detail}`,
        }
      : item,
  );
}

export function bumpsAfter(workout: Workout, history: Workout[], units: Unit, current: Record<string, number>): Record<string, number> {
  const step = units === "kg" ? 1.25 : 2.5;
  const next = { ...current };
  const ids = new Set(workout.sets.filter((s) => !s.warmup).map((s) => s.exerciseId));
  for (const id of ids) {
    const heavy = workout.sets.filter((s) => s.exerciseId === id && !s.warmup).reduce((best, s) => Math.max(best, s.weight), 0);
    if (heavy <= 0) continue;
    let previous = 0;
    for (const past of history) {
      if (!past.finishedAt || past.id === workout.id) continue;
      for (const set of past.sets) {
        if (set.exerciseId === id && !set.warmup) previous = Math.max(previous, set.weight);
      }
    }
    if (previous > 0 && heavy >= previous) next[id] = Math.round(((next[id] ?? 0) + step) * 100) / 100;
  }
  return next;
}
