import { flushSync } from "react-dom";
import { useEffect, useState } from "react";
import { Play } from "./icons";
import { getProgram, volumeOf, weekStats } from "@/lib/ember/metrics";
import { formatDay, formatDuration, fmt, dayKey } from "@/lib/ember/dates";
import { nextDay } from "@/lib/ember/metrics";
import { useEmber } from "@/lib/ember/store";
import { Card, Dial, PrimaryButton, SectionLabel } from "./bits";

export function Train() {
  const workouts = useEmber((s) => s.workouts);
  const exercises = useEmber((s) => s.exercises);
  const programId = useEmber((s) => s.programId);
  const units = useEmber((s) => s.profile.units);
  const startWorkout = useEmber((s) => s.startWorkout);
  const openSession = useEmber((s) => s.openSession);
  const deleteWorkout = useEmber((s) => s.deleteWorkout);
  const program = getProgram(programId);
  const upcoming = nextDay(workouts, program);
  const active = workouts.find((w) => !w.finishedAt);
  const history = [...workouts].filter((w) => w.finishedAt).sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
  const habits = useEmber((s) => s.habits);
  const habitLogs = useEmber((s) => s.habitLogs);
  const checkins = useEmber((s) => s.checkins);
  const plans = useEmber((s) => s.plans);
  const today = dayKey();
  const easedToday = plans.find((item) => item.date === today && item.eased && !item.done);
  const stats = weekStats(workouts, habits, habitLogs, checkins);
  const [openId, setOpenId] = useState<string | null>(history[0]?.id ?? null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [peekId, setPeekId] = useState<string | null>(null);
  useEffect(()=>{ const show=(e:Event)=>{const hit=(e as CustomEvent).detail;if(hit?.kind!=="Workout")return;const workout=useEmber.getState().workouts.find((w)=>w.id===hit.id);if(!workout)return;if(!workout.finishedAt){useEmber.getState().openSession();return;}flushSync(()=>setOpenId(workout.id));document.getElementById(`workout-${workout.id}`)?.scrollIntoView({block:"center"});};window.addEventListener("ember-search-result",show);return()=>window.removeEventListener("ember-search-result",show);},[]);

  return (
    <div className="flex flex-col gap-6 px-4 pt-4 pb-8">
      <header>
        <p className="text-muted">{program.name}. {program.blurb}</p>
      </header>
      <Dial
        size={210}
        rings={[{ pct: Math.min(1, stats.sessions / 4), color: "var(--color-move)" }]}
        value={Math.round(stats.volume).toLocaleString("en-US")}
        unit={units}
        caption="This week"
        label={`Training load ${Math.round(stats.volume)} ${units} across ${stats.sessions} sessions`}
      />
      <p className="text-center text-muted">{stats.sessions >= 2 ? "Load is steady this week." : "Room for another session this week."}</p>

      {easedToday && (
        <p className="text-sm text-muted">Today’s hard session is a walk instead. Start it from Today, or lift here if you still want the barbell.</p>
      )}

      {active && (
        <Card hero>
          <SectionLabel>Open</SectionLabel>
          <h2 className="mt-1 font-display text-3xl">{active.name}</h2>
          <p className="mt-1 text-muted">{active.sets.length} sets logged</p>
          <div className="mt-4">
            <PrimaryButton onClick={openSession}>Resume</PrimaryButton>
          </div>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        {program.days.map((day) => {
          const isNext = day.id === upcoming.id;
          const muscles = day.exercises
            .map((ex) => exercises.find((e) => e.id === ex.exerciseId)?.muscle)
            .filter((muscle): muscle is string => Boolean(muscle));
          if (!(isNext && !active)) return null;
          return (
            <div key={day.id} className="grid grid-cols-5 gap-3">
              <Card className="col-span-3 flex flex-col justify-between">
                <div>
                  <span className="text-sm font-medium text-[var(--color-move)]">Next</span>
                  <h2 className="mt-1 font-display text-3xl">{day.name}</h2>
                  <p className="mt-1 text-muted">{day.focus}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Start ${day.name}`}
                  onClick={() =>
                    startWorkout(
                      day.id,
                      day.name,
                      day.exercises.map((e) => e.exerciseId),
                    )
                  }
                  className="press glass-cta mt-4 grid size-16 place-items-center rounded-full text-[#271610]"
                >
                  <Play className="size-7" fill="currentColor" strokeWidth={1.5} />
                </button>
              </Card>
              <Card className="col-span-2 flex flex-col items-center">
                <MuscleMap hot={muscles} />
                <p className="ember-label mt-2 text-center">{muscles.slice(0, 3).join(" · ") || "Full body"}</p>
              </Card>
            </div>
          );
        })}
        <div className="grid grid-cols-2 gap-2">
          {program.days.map((day) => {
            const isNext = day.id === upcoming.id;
            if (isNext && !active) return null;
            const open = peekId === day.id;
            return (
              <div key={day.id} className="ember-card flex flex-col rounded-3xl p-4">
                <button type="button" onClick={() => setPeekId(open ? null : day.id)} className="press text-left">
                  <h2 className="font-display text-2xl">{day.name}</h2>
                  <p className="mt-1 text-sm text-muted">{day.focus}</p>
                </button>
                {open && (
                  <ul className="mt-2 flex flex-col gap-0.5 text-sm text-muted">
                    {day.exercises.map((ex) => (
                      <li key={ex.exerciseId}>
                        {exercises.find((e) => e.id === ex.exerciseId)?.name ?? ex.exerciseId}
                        <span className="text-faint"> · {ex.sets} × {ex.reps}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  aria-label={active ? "Resume open session" : `Start ${day.name}`}
                  onClick={() =>
                    startWorkout(
                      day.id,
                      day.name,
                      day.exercises.map((e) => e.exerciseId),
                    )
                  }
                  className="press mt-3 grid size-12 place-items-center self-start rounded-full bg-surface text-fg"
                >
                  <Play className="size-6" fill="currentColor" strokeWidth={1.5} />
                </button>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => startWorkout(null, "Open session", [])}
          className="press h-12 rounded-full border border-border text-sm text-muted"
        >
          Start a blank session
        </button>
      </div>

      <div>
        <SectionLabel>History</SectionLabel>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Finished sessions land here, with volume and the sets you actually did.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {history.slice(0, 16).map((w) => {
              const open = openId === w.id;
              const minutes = w.finishedAt ? formatDuration(w.finishedAt - w.startedAt) : "";
              return (
                <li id={`workout-${w.id}`} key={w.id} className="rounded-4xl bg-surface">
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : w.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  >
                    <span>
                      <span className="block text-sm">{w.name}</span>
                      <span className="text-xs text-faint">{formatDay(w.date, "short")} · {minutes}</span>
                    </span>
                    <span className="text-sm text-muted tabular-nums">{fmt(volumeOf(w))} {units}</span>
                  </button>
                  {open && (
                    <div className="border-t border-border px-4 py-3">
                      <ul className="flex flex-col gap-1 text-sm">
                        {w.sets.map((s) => (
                          <li key={s.id} className="flex justify-between gap-3 tabular-nums">
                            <span className="text-muted">{exercises.find((e) => e.id === s.exerciseId)?.name ?? "Lift"}</span>
                            <span>
                              {s.weight} × {s.reps}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {w.notes && <p className="mt-3 text-sm text-muted">{w.notes}</p>}
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmId === w.id) deleteWorkout(w.id);
                          else setConfirmId(w.id);
                        }}
                        className="mt-3 text-sm text-faint"
                      >
                        {confirmId === w.id ? "Tap again to delete" : "Delete session"}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function MuscleMap({ hot }: { hot: string[] }) {
  const on = (names: string[]) => names.some((name) => hot.includes(name));
  const fill = (names: string[]) => (on(names) ? "var(--color-lift)" : "color-mix(in srgb, var(--color-fg) 14%, transparent)");
  return (
    <svg viewBox="0 0 120 200" className="h-40 w-full" role="img" aria-label={hot.length ? `Muscles: ${hot.join(", ")}` : "Muscle map"}>
      <circle cx="60" cy="18" r="12" fill="color-mix(in srgb, var(--color-fg) 18%, transparent)" />
      <ellipse cx="28" cy="48" rx="12" ry="9" fill={fill(["Shoulders", "Rear delts"])} />
      <ellipse cx="92" cy="48" rx="12" ry="9" fill={fill(["Shoulders", "Rear delts"])} />
      <path d="M40 42h40l-3 34H43z" fill={fill(["Chest", "Back"])} />
      <rect x="14" y="56" width="14" height="42" rx="7" fill={fill(["Biceps", "Triceps"])} />
      <rect x="92" y="56" width="14" height="42" rx="7" fill={fill(["Biceps", "Triceps"])} />
      <path d="M46 78h28l-2 28H48z" fill={fill(["Core"])} />
      <ellipse cx="48" cy="112" rx="12" ry="8" fill={fill(["Glutes", "Hamstrings"])} />
      <ellipse cx="72" cy="112" rx="12" ry="8" fill={fill(["Glutes", "Hamstrings"])} />
      <rect x="38" y="116" width="16" height="46" rx="8" fill={fill(["Quads"])} />
      <rect x="66" y="116" width="16" height="46" rx="8" fill={fill(["Quads"])} />
      <rect x="40" y="164" width="12" height="26" rx="6" fill={fill(["Calves"])} />
      <rect x="68" y="164" width="12" height="26" rx="6" fill={fill(["Calves"])} />
    </svg>
  );
}
