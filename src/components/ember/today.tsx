import { DailyHub, CompanionGreeting } from "./life-hub";
import { useCompanionMood, useFocusSnapshot, openFocus } from "./use-companion";
import { TaskPreview } from "./tasks";
import { useState } from "react";
import { Activity, BookOpen, Droplets, Flame, Footprints, Moon, Sun, Heart, ArrowUpRight, Check, ListTodo } from "./icons";
import type { LucideIcon } from "./icons";
import { dayKey, formatDay, greeting, hourOf, trimNum, weekdayLetter } from "@/lib/ember/dates";
import { useNow } from "@/lib/ember/now";
import {
  activeWorkout,
  checkinOn,
  dayLine,
  dayShowedUp,
  dayTrained,
  getProgram,
  habitRatio,
  habitValue,
  habitsDone,
  lastDays,
  latestPr,
  macrosFor,
  nextDay,
  readiness,
  streak,
  weightSeries,
} from "@/lib/ember/metrics";
import { useEmber } from "@/lib/ember/store";
import type { HabitIcon } from "@/lib/ember/types";
import { effortLabel, formatDistance, SPORT_LABEL, trainingShape } from "@/lib/ember/world";
import { acwrBand, buildLab } from "@/lib/ember/lab";
import { ALL_ON, argue, latestSoreness } from "@/lib/ember/argue";
import { cn } from "@/lib/cn";
import { toast } from "sonner";
import { AcroText, Bar, Card, CountUp, Dial, PrimaryButton, SectionLabel } from "./bits";
import { FirstRun } from "./first-run";
import { BodySheet, CheckInSheet } from "./sheets";

const ICONS: Record<HabitIcon, LucideIcon> = {
  sun: Sun,
  droplets: Droplets,
  footprints: Footprints,
  book: BookOpen,
  moon: Moon,
  move: Activity,
  flame: Flame,
};

export function Today() {
  const state = useEmber();
  const mood = useCompanionMood();
  const now = useNow();
  const today = dayKey(now);
  const program = getProgram(state.programId);
  const upcoming = nextDay(state.workouts, program);
  const active = activeWorkout(state.workouts);
  const macros = macrosFor(state.meals, today);
  const waterHabit = state.habits.find((h) => h.id === "water");
  const water = waterHabit ? habitValue(state.habitLogs, waterHabit.id, today) : 0;
  const waterMax = waterHabit?.target ?? 8;
  const done = habitsDone(state.habits, state.habitLogs, today);
  const ratio = habitRatio(state.habits, state.habitLogs, today);
  const trained = dayTrained(state.workouts, today);
  const run = streak(state.habits, state.habitLogs, state.workouts, today);
  const checkin = checkinOn(state.checkins, today);
  const score = checkin ? readiness(checkin) : null;
  const weights = weightSeries(state.body);
  const latestWeight = weights.at(-1);
  const mark = latestPr(state.workouts, state.exercises);
  const days = lastDays(today, 7);
  const todayPlan = state.plans.find((item) => item.date === today && !item.done);
  const walkDay = Boolean(todayPlan && todayPlan.eased && todayPlan.kind === "endurance");
  const shortDay = Boolean(todayPlan?.short && todayPlan.kind === "lift");
  const [checkOpen, setCheckOpen] = useState(false);
  const [bodyOpen, setBodyOpen] = useState(false);

  const name = state.profile.name.trim();
  const hello = name ? `${greeting(now)}, ${name}.` : `${greeting(now)}.`;
  const proteinRatio = state.targets.protein > 0 ? macros.protein / state.targets.protein : 0;
  const habitR = state.habits.length > 0 ? done / state.habits.length : 0;
  const weekHits = days.filter((d) => dayTrained(state.workouts, d)).length;

  const dueTasks = state.tasks.filter((t) => !t.completedAt && t.due && t.due <= today).length;

  return (
    <div className="clay-today flex flex-col gap-6 px-4 pt-6 pb-8">
      <header className="clay-today-header"><div><p className="clay-date"><Sun size={15} />{formatDay(today, "long")}</p><p className="clay-hello">{hello}</p></div><button type="button" className="clay-avatar clay-mobile-profile" aria-label="Open your profile" onClick={() => state.setTab("you")}>{(name[0] || "Y").toUpperCase()}</button></header>
      <section className="clay-welcome clay-welcome-compact" aria-label="Your daily companion">
        <div className="clay-welcome-copy"><span className="clay-gentle-tag"><Heart size={13} />At your own pace</span><h1>{mood === "celebrate" ? <>Small wins.<br />Big smiles.</> : mood === "sleep" ? <>Slow down.<br />Settle in.</> : mood === "focus" ? <>Your time.<br />One thing.</> : <>A little care.<br />A better day.</>}</h1><p>{mood === "celebrate" ? "You made progress today. Take a moment to enjoy it." : mood === "sleep" ? "The rest can wait. A gentler pace is welcome here." : mood === "focus" ? "Your focus timer is running. Let the other things wait." : checkin ? "Your check-in is saved. Follow your own rhythm today." : "How are you feeling? Make a little space for yourself."}</p><button type="button" className="clay-primary-button" onClick={() => setCheckOpen(true)}>{checkin ? "Edit check-in" : "Check in"}<ArrowUpRight size={17} /></button></div>
        <CompanionGreeting className="clay-companion-art" mood={mood} />
      </section>
      <DailyHub />
      <TaskPreview />
      <DailyEssentials />
      <FirstRun />
      <div className="clay-day-pills"><span><ListTodo size={14} />{dueTasks} {dueTasks === 1 ? "task" : "tasks"} for today</span><span><Sun size={14} />{done} of {state.habits.length} habits</span><span><Flame size={14} />{run} day streak</span></div>
      <section className="ember-card daily-rituals rounded-3xl p-4">
        <SectionLabel>Your daily rituals</SectionLabel>
        <p className="ember-label mt-2 tabular-nums">
          {run === 0 ? "No streak yet" : run === 1 ? "1-day streak" : <><CountUp value={run} />-day streak</>}
        </p>
        <ul className="mt-2 flex flex-col">
          {state.habits.map((habit) => {
            const Icon = ICONS[habit.icon] ?? Flame;
            const value = habitValue(state.habitLogs, habit.id, today);
            const complete = value >= habit.target;
            if (habit.kind === "check") {
              return (
                <li key={habit.id} className="border-t border-border">
                  <button
                    type="button"
                    onClick={() => state.setHabitValue(habit.id, today, complete ? 0 : habit.target)}
                    className={cn(
                      "press flex h-14 w-full items-center gap-3 text-left",
                      complete ? "text-primary" : "text-fg",
                    )}
                  >
                    <Icon className={cn("size-5", complete ? "text-primary" : "text-muted")} strokeWidth={1.75} />
                    <span className="flex-1 text-sm">{habit.name}</span>
                    <span className="text-xs text-faint">{complete ? "Done" : "Open"}</span>
                  </button>
                </li>
              );
            }
            return (
              <li key={habit.id} className="flex items-center gap-2 border-t border-border py-2">
                <Icon className={cn("size-5 shrink-0", complete ? "text-primary" : "text-muted")} strokeWidth={1.75} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{habit.name}</p>
                  <p className="text-xs text-faint tabular-nums">
                    {habit.step >= 100 ? value.toLocaleString("en-US") : value}
                    {habit.unit ? ` ${habit.unit}` : ""} · {habit.target.toLocaleString("en-US")}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Decrease ${habit.name}`}
                  onClick={() => state.setHabitValue(habit.id, today, value - habit.step)}
                  className="press flex size-11 items-center justify-center rounded-full bg-raised text-lg text-fg"
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label={`Increase ${habit.name}`}
                  onClick={() => state.setHabitValue(habit.id, today, value + habit.step)}
                  className="press flex size-11 items-center justify-center rounded-full bg-raised text-lg text-fg"
                >
                  +
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <SectionLabel>Your health at a glance</SectionLabel>
      <div className="ember-hero">
      <Dial
        size={148}
        rings={[
          { pct: weekHits / 7, color: "var(--color-move)" },
          { pct: proteinRatio, color: "var(--color-fuel)" },
          { pct: habitR, color: "var(--color-habit)" },
        ]}
        value={score == null ? "—" : <CountUp value={score} />}
        caption="Ready"
        label={`Readiness ${score == null ? "not checked in" : score}. Protein ${macros.protein} of ${state.targets.protein} grams. Habits ${done} of ${state.habits.length}. Trained ${weekHits} of 7 days.`}
      />
      <div className="grid grid-cols-3 gap-2">
        <LegendTile color="var(--color-move)" label="Move" value={`${weekHits}/7`} />
        <LegendTile color="var(--color-fuel)" label="Protein" value={`${macros.protein}/${state.targets.protein}g`} />
        <LegendTile color="var(--color-habit)" label="Habits" value={`${done}/${state.habits.length}`} />
      </div>
      </div>


      <p className="text-muted">
        {dayLine({
          trained,
          habitRatio: ratio,
          hour: hourOf(now),
          hasCheckin: Boolean(checkin),
          nextName: upcoming.name,
        })}
      </p>

      <div className="ember-card flex flex-col gap-2 rounded-3xl px-4 py-4">
        <div className="flex gap-1.5" aria-hidden="true">
        {days.map((d) => {
          const on = dayTrained(state.workouts, d);
          const mid = !on && dayShowedUp(state.habits, state.habitLogs, state.workouts, d);
          return <div key={d} className={cn("h-1.5 flex-1 rounded-full", d === today || on ? "bg-[var(--color-move)]" : mid ? "bg-[var(--color-habit)]" : "bg-raised", on && d !== today && "opacity-55")} />;
        })}
        </div>
        <div className="flex gap-1.5">
          {days.map((d) => (
            <span key={d} className="ember-label flex-1 text-center">
              {weekdayLetter(d)}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
      <Card className="col-span-2">
        <SectionLabel>{active ? "In progress" : "Up next"}</SectionLabel>
        <h2 className="mt-2 font-display text-3xl">{active ? active.name : walkDay ? todayPlan?.title : upcoming.name}</h2>
        <p className="mt-1 text-sm text-muted">
          {active ? "Session is still open." : walkDay ? todayPlan?.detail : upcoming.focus}
        </p>
        {!active && shortDay && <p className="mt-2 text-sm text-muted">Short day. Stop one set before the aim.</p>}
        {!active && !walkDay && (
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-muted">
            {upcoming.exercises.slice(0, 4).map((ex) => {
              const nameOf = state.exercises.find((e) => e.id === ex.exerciseId)?.name ?? ex.exerciseId;
              return (
                <li key={ex.exerciseId}>
                  {nameOf}
                  <span className="text-faint"> · {ex.sets}×{ex.reps}</span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4">
          <PrimaryButton
            tone={state.usingSample ? "quiet" : "fill"}
            onClick={() => {
              if (active) {
                state.openSession();
                return;
              }
              if (walkDay) {
                state.openRecord();
                return;
              }
              state.startWorkout(
                upcoming.id,
                upcoming.name,
                upcoming.exercises.map((e) => e.exerciseId),
              );
            }}
          >
            {active ? "Resume session" : walkDay ? "Start the walk" : "Start session"}
          </PrimaryButton>
        </div>
      </Card>

      <div className="col-span-2">
        <CallPeek />
      </div>
      <LabPeek />
      <RecoveryNote />
      <button type="button" onClick={() => setBodyOpen(true)} className="press ember-card rounded-3xl p-4 text-left">
        <SectionLabel>Weight</SectionLabel>
        <p className="mt-2 font-display text-3xl tabular-nums">
          {latestWeight ? trimNum(latestWeight.weight) : "—"}
          <span className="ml-1 font-sans text-sm text-muted">{latestWeight ? state.profile.units : ""}</span>
        </p>
        <p className="mt-1 text-xs text-faint">{latestWeight ? formatDay(latestWeight.date, "tiny") : "Log today"}</p>
      </button>
      <div className="ember-card rounded-3xl p-4">
        <SectionLabel>Latest mark</SectionLabel>
        {mark ? (
          <>
            <p className="mt-2 text-sm">{mark.exercise.name}</p>
            <p className="font-display text-2xl tabular-nums">
              {trimNum(mark.set.weight)} × {mark.set.reps}
            </p>
            <p className="text-xs text-faint">{formatDay(mark.when, "tiny")}</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">PRs show up after a second session on a lift.</p>
        )}
      </div>
      <button type="button" onClick={() => setCheckOpen(true)} className="press ember-card col-span-2 flex items-center justify-between gap-3 rounded-3xl px-4 py-3 text-left">
        <p className="text-sm text-muted">
          {checkin
            ? `Slept ${trimNum(checkin.sleep)}h · energy ${checkin.energy} · soreness ${checkin.soreness} · water ${water}/${waterMax}`
            : `Check in to set the readiness number. Water ${water}/${waterMax}.`}
        </p>
        <span className="shrink-0 font-medium text-primary">{checkin ? "Update" : "Check in"}</span>
      </button>
      </div>

      <Slate today={today} />

      <CheckInSheet open={checkOpen} onClose={() => setCheckOpen(false)} />
      <BodySheet open={bodyOpen} onClose={() => setBodyOpen(false)} />
    </div>
  );
}

function RecoveryNote() {
  const activities = useEmber((s) => s.activities);
  const workouts = useEmber((s) => s.workouts);
  const plans = useEmber((s) => s.plans);
  const easeNext = useEmber((s) => s.easeNext);
  const undoEased = useEmber((s) => s.undoEased);
  const today = dayKey();
  const shape = trainingShape(activities, workouts, today);
  const spent = shape.fatigue;
  const budget = Math.max(40, Math.round(shape.fitness * 1.15));
  const eased = plans.find((item) => item.eased && !item.done && item.date >= today);
  return (
    <Card className="flex h-full flex-col gap-3">
      <SectionLabel>Recovery</SectionLabel>
      <Bar label="Week load" value={spent} max={budget} hint={`${spent} / ${budget}`} color="var(--color-sleep)" />
      <p className="text-sm leading-relaxed text-muted">
        {spent > budget ? "The budget is spent. A hard day can become a walk." : "Load is inside the week you have been building."}
      </p>
      {eased ? (
        <button type="button" onClick={() => undoEased(eased.id)} className="press mt-auto text-left text-sm text-primary">
          Undo the walk. Back to {eased.hold?.title ?? "the hard day"}.
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (!easeNext()) toast("No hard day left to soften.");
            else toast("Next hard day is a walk.");
          }}
          className="press mt-auto text-left text-sm text-primary"
        >
          Make the next hard day a walk
        </button>
      )}
    </Card>
  );
}

function LegendTile({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className="ember-card rounded-3xl px-3 py-4 text-center">
      <p className="text-base leading-tight font-semibold tracking-tight whitespace-nowrap tabular-nums" style={{ color }}>
        {value}
      </p>
      <p className="ember-label mt-2">{label}</p>
    </div>
  );
}

function CallPeek() {
  const state = useEmber();
  const setTab = useEmber((s) => s.setTab);
  const setStudyLens = useEmber((s) => s.setStudyLens);
  const today = dayKey();
  const lab = buildLab({
    today,
    units: state.profile.units,
    activities: state.activities,
    workouts: state.workouts,
    exercises: state.exercises,
    meals: state.meals,
    checkins: state.checkins,
    body: state.body,
    targets: state.targets,
  });
  const call = argue(lab, latestSoreness(state.checkins, today), ALL_ON);
  return (
    <Card className="h-full">
      <div className="flex items-baseline justify-between gap-3">
        <SectionLabel>The call</SectionLabel>
        <button
          type="button"
          onClick={() => {
            setStudyLens("if");
            setTab("study");
          }}
          className="text-sm text-primary"
        >
          Argue with it
        </button>
      </div>
      <p className="mt-2 font-display text-5xl leading-none">{call.word}</p>
      <p className="mt-3 text-sm leading-relaxed text-muted">{call.line}</p>
    </Card>
  );
}

function LabPeek() {
  const state = useEmber();
  const setTab = useEmber((s) => s.setTab);
  const today = dayKey();
  const lab = buildLab({
    today,
    units: state.profile.units,
    activities: state.activities,
    workouts: state.workouts,
    exercises: state.exercises,
    meals: state.meals,
    checkins: state.checkins,
    body: state.body,
    targets: state.targets,
  });
  return (
    <Card className="h-full">
      <div className="flex items-baseline justify-between gap-3">
        <SectionLabel>Lab</SectionLabel>
        <button type="button" onClick={() => setTab("study")} className="text-sm text-primary">
          Study it
        </button>
      </div>
      <p className="mt-2 font-display text-4xl tabular-nums">{lab.acwr == null ? "—" : lab.acwr.toFixed(2)}</p>
      <div className="ember-label text-xs text-faint">
        <AcroText text="ACWR" />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted">{acwrBand(lab.acwr)}</p>
      <p className="mt-2 text-sm text-muted">
        {lab.vdot == null ? "VDOT waits on a run of 5 km." : `VDOT ${lab.vdot.toFixed(1)}${lab.prediction?.easy ? " from an easy run" : ""}`}
        {lab.ramp == null ? "" : ` · ramp ${lab.ramp > 0 ? "+" : ""}${Math.round(lab.ramp * 100)}%`}
      </p>
    </Card>
  );
}

function daysBetween(from: string, to: string): number {
  const a = from.split("-").map(Number);
  const b = to.split("-").map(Number);
  return Math.round((Date.UTC(b[0] || 1970, (b[1] || 1) - 1, b[2] || 1) - Date.UTC(a[0] || 1970, (a[1] || 1) - 1, a[2] || 1)) / 86400000);
}

function Slate({ today }: { today: string }) {
  const plans = useEmber((s) => s.plans);
  const races = useEmber((s) => s.races);
  const activities = useEmber((s) => s.activities);
  const units = useEmber((s) => s.profile.units);
  const togglePlan = useEmber((s) => s.togglePlan);
  const setTab = useEmber((s) => s.setTab);
  const openComposer = useEmber((s) => s.openComposer);
  const startWorkout = useEmber((s) => s.startWorkout);
  const programId = useEmber((s) => s.programId);
  const slate = plans.filter((p) => p.date === today);
  const nextRace = [...races].filter((r) => r.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const last = [...activities].sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)))[0];
  const program = getProgram(programId);

  return (
    <div className="flex flex-col gap-3">
      {(nextRace || last) && (
        <div className="grid grid-cols-2 gap-3">
          {nextRace && (
            <button type="button" onClick={() => setTab("plan")} className={cn("press ember-card rounded-3xl p-4 text-left", !last && "col-span-2")}>
              <SectionLabel>{nextRace.priority} race</SectionLabel>
              <p className="mt-1 font-display text-2xl">{nextRace.name}</p>
              <p className="mt-1 text-sm text-muted">
                {daysBetween(today, nextRace.date)} days · {formatDistance(nextRace.distanceM, units, nextRace.sport)}
              </p>
            </button>
          )}
          {last && (
            <button type="button" onClick={() => setTab("move")} className={cn("press ember-card rounded-3xl p-4 text-left", !nextRace && "col-span-2")}>
              <SectionLabel>Last effort</SectionLabel>
              <p className="mt-1 text-sm">{last.name}</p>
              <p className="text-xs text-muted tabular-nums">
                {SPORT_LABEL[last.sport]} · {formatDistance(last.distanceM, units, last.sport)} · {effortLabel(last, units)}
              </p>
            </button>
          )}
        </div>
      )}

      <Card>
        <div className="flex items-baseline justify-between gap-3">
          <SectionLabel>On the slate</SectionLabel>
          <button type="button" onClick={() => setTab("plan")} className="text-sm text-primary">
            Open plan
          </button>
        </div>
        {slate.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nothing written for today. The plan tab is where the week gets decided.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {slate.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => togglePlan(item.id)}
                  className={cn(
                    "press h-11 flex-1 rounded-2xl border px-3 text-left text-sm",
                    item.done ? "border-primary bg-primary-soft" : "border-border",
                  )}
                >
                  {item.title}
                  <span className="text-faint"> · {item.done ? "Done" : item.kind}</span>
                </button>
                {item.kind === "lift" && (
                  <button
                    type="button"
                    onClick={() => {
                      const day = program.days.find((d) => d.id === item.templateId);
                      startWorkout(day ? day.id : null, item.title, day ? day.exercises.map((e) => e.exerciseId) : []);
                    }}
                    className="press h-11 rounded-full border border-border px-4 text-fg"
                  >
                    Start
                  </button>
                )}
                {item.kind === "endurance" && item.sport && (
                  <button
                    type="button"
                    onClick={() =>
                      openComposer({
                        sport: item.sport ?? "run",
                        name: item.title,
                        distanceM: item.distanceM,
                        durationMin: item.durationMin,
                        planId: item.id,
                      })
                    }
                    className="press h-11 rounded-full border border-border px-4 text-fg"
                  >
                    Log
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function DailyEssentials() {
  const state = useEmber();
  const focus = useFocusSnapshot();
  const today = dayKey(new Date());
  const water = state.habits.find((h) => h.id === "water");
  const value = water ? habitValue(state.habitLogs, water.id, today) : 0;
  const seconds = focus ? Math.max(0, Math.ceil((focus.endsAt - Date.now()) / 1000)) : 0;
  return <section className="daily-essentials" aria-label="Daily essentials">
    <button type="button" onClick={openFocus}><BookOpen size={19} /><span><strong>{focus ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,"0")} remaining` : "Make room to focus"}</strong><small>{focus ? focus.title : "Open your focus timer"}</small></span><ArrowUpRight size={16} /></button>
    {water ? <button type="button" disabled={value >= water.target} onClick={() => state.setHabitValue(water.id, today, Math.min(water.target, value + water.step))}><Droplets size={19} /><span><strong>{value >= water.target ? "Water goal reached" : "A sip of water"}</strong><small>{value}/{water.target}{water.unit ? ` ${water.unit}` : ""} · {value >= water.target ? "Nice work" : "Tap to add"}</small></span>{value >= water.target ? <Check size={16} /> : <span aria-hidden="true">+</span>}</button> : <button type="button" onClick={() => state.setTab("fuel")}><Droplets size={19} /><span><strong>A little nourishment</strong><small>Open your food log</small></span><ArrowUpRight size={16}/></button>}
  </section>;
}
