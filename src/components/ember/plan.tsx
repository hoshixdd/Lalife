import { useState } from "react";
import { toast } from "sonner";
import { formatDay, trimNum } from "@/lib/ember/dates";
import { dayKey } from "@/lib/ember/dates";
import { getProgram, lastDays } from "@/lib/ember/metrics";
import { useEmber } from "@/lib/ember/store";
import type { PlanItem, PlanKind, RacePriority, Sport } from "@/lib/ember/types";
import {
  blockWeek,
  displayDistance,
  distanceUnit,
  formatDistance,
  formatHms,
  metersFrom,
  monthCells,
  PHASE_LABEL,
  PHASES,
  SESSION_LIBRARY,
  shiftMonth,
  SPORT_LABEL,
  trainingShape,
  weekActual,
  weeklyLoad,
} from "@/lib/ember/world";
import { cn } from "@/lib/cn";
import { Bar, Card, Dial, DrawBars, Field, parseNum, PrimaryButton, SectionLabel, Sheet } from "./bits";

const SPORTS: Sport[] = ["run", "ride", "swim", "hike", "row", "walk"];
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function Plan() {
  const state = useEmber();
  const today = dayKey();
  const units = state.profile.units;
  const [cursor, setCursor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [custom, setCustom] = useState(false);
  const [raceOpen, setRaceOpen] = useState(false);
  const shape = trainingShape(state.activities, state.workouts, today);
  const actual = weekActual(state.activities, state.workouts, today);
  const program = getProgram(state.programId);
  const cells = monthCells(cursor);
  const loads = weeklyLoad(state.activities, state.workouts, today);
  const dayPlans = state.plans.filter((p) => p.date === selected).sort((a, b) => a.title.localeCompare(b.title));
  const dayActs = state.activities.filter((a) => a.date === selected);
  const dayLifts = state.workouts.filter((w) => w.date === selected && w.finishedAt);
  const upcoming = [...state.races].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="flex flex-col gap-6 px-4 pt-6 pb-8">
      <header>
        <SectionLabel>Plan</SectionLabel>
        <p className="text-muted">The week, written down. A block, a calendar, and the races you’re actually pointing at.</p>
      </header>

      <Card hero className="flex flex-col gap-3">
        {state.block ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <SectionLabel>{PHASE_LABEL[state.block.phase]}</SectionLabel>
              <span className="text-xs text-muted tabular-nums">
                {blockWeek(state.block, today) === 0 ? "Not started" : `Week ${blockWeek(state.block, today)} of ${state.block.weeks}`}
              </span>
            </div>
            <h2 className="font-display text-3xl">{state.block.name}</h2>
            <p className="text-sm text-muted">{state.block.focus}</p>
            <div className="flex flex-wrap gap-2">
              {PHASES.map((phase) => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => state.setBlock({ phase })}
                  className={cn(
                    "h-10 rounded-full px-3 text-sm",
                    state.block?.phase === phase ? "bg-raised text-primary" : "bg-raised text-muted",
                  )}
                >
                  {PHASE_LABEL[phase]}
                </button>
              ))}
            </div>
            <Field label="Block name" value={state.block.name} onChange={(name) => state.setBlock({ name })} />
            <Field label="Focus" value={state.block.focus} onChange={(focus) => state.setBlock({ focus })} />
          </>
        ) : (
          <>
            <SectionLabel>No block</SectionLabel>
            <p className="text-sm text-muted">A block is just a stretch of weeks with one job. Base, then build.</p>
            <PrimaryButton onClick={() => state.startBlock()}>Start a 4-week base</PrimaryButton>
          </>
        )}
      </Card>

      <div className="grid grid-cols-3 gap-2">
        <Meter label="Fitness" value={shape.fitness} hint="6-week" />
        <Meter label="Fatigue" value={shape.fatigue} hint="7-day" />
        <Meter label="Form" value={shape.form} hint={shape.form >= 0 ? "Fresh" : "Loaded"} />
      </div>
      <p className="text-sm text-muted">Form is fitness minus fatigue. Positive means the recent week was lighter than your average.</p>
      <button type="button" onClick={() => state.setTab("study")} className="text-left text-sm text-primary">
        The study desk has the formulas, a quiz, and a coach.
      </button>

      <div className="flex items-center gap-3">
        <Dial
          size={148}
          rings={[{ pct: Math.min(1, actual.liftSessions / Math.max(1, state.weekTargets.liftSessions)), color: "var(--color-move)" }]}
          value={String(actual.liftSessions)}
          unit="lifts"
          caption="This week"
          label={`${actual.liftSessions} of ${state.weekTargets.liftSessions} lifts this week`}
        />
        <div className="grid flex-1 grid-cols-7 gap-1">
          {lastDays(today, 7).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSelected(d)}
              className={cn(
                "glass-static flex h-14 flex-col items-center justify-center rounded-2xl text-sm tabular-nums",
                d === selected ? "text-primary" : "text-fg",
              )}
            >
              {Number(d.slice(8))}
            </button>
          ))}
        </div>
      </div>
      <DrawBars values={loads.map((bucket) => bucket.load)} label="Eight weeks of load" color="var(--color-move)" />
      <p className="text-xs text-faint">Eight weeks of load. Lifts and miles share one scale.</p>

      <Card className="flex flex-col gap-3">
        <SectionLabel>Week targets</SectionLabel>
        <Bar
          label="On foot"
          value={actual.runM}
          max={Math.max(state.weekTargets.runM, 1)}
          hint={`${formatDistance(actual.runM, units, "run")} / ${formatDistance(state.weekTargets.runM, units, "run")}`}
        />
        <Bar
          label="Bike"
          value={actual.rideM}
          max={Math.max(state.weekTargets.rideM, 1)}
          hint={`${formatDistance(actual.rideM, units, "ride")} / ${formatDistance(state.weekTargets.rideM, units, "ride")}`}
        />
        <Bar
          label="Lifts"
          value={actual.liftSessions}
          max={Math.max(state.weekTargets.liftSessions, 1)}
          hint={`${actual.liftSessions} / ${state.weekTargets.liftSessions}`}
        />
        <WeekFields />
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setCursor(shiftMonth(cursor, -1))} className="press h-11 rounded-full px-3 text-sm text-muted">
            Prev
          </button>
          <h2 className="font-display text-2xl">{monthTitle(cursor)}</h2>
          <button type="button" onClick={() => setCursor(shiftMonth(cursor, 1))} className="press h-11 rounded-full px-3 text-sm text-muted">
            Next
          </button>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-faint">
          {WEEKDAYS.map((letter, i) => (
            <span key={`${letter}-${i}`}>{letter}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((day, i) => {
            if (!day) return <span key={`empty-${i}`} />;
            const planned = state.plans.some((p) => p.date === day);
            const logged = state.activities.some((a) => a.date === day) || state.workouts.some((w) => w.date === day && w.finishedAt);
            const on = day === selected;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelected(day)}
                className={cn(
                  "flex h-11 flex-col items-center justify-center rounded-xl text-sm tabular-nums",
                  on ? "bg-raised text-primary" : "bg-raised text-fg",
                  day === today && !on && "text-primary",
                )}
              >
                {Number(day.slice(8))}
                <span className={cn("h-1 w-1 rounded-full", planned ? (on ? "bg-primary-fg" : "bg-primary") : logged ? "bg-muted" : "bg-transparent")} />
              </button>
            );
          })}
        </div>
      </Card>

      <div>
        <SectionLabel>{formatDay(selected, "long")}</SectionLabel>
        {dayPlans.length === 0 && dayActs.length === 0 && dayLifts.length === 0 && (
          <p className="mt-2 text-sm text-muted">Nothing on this day yet.</p>
        )}
        <ul className="mt-3 flex flex-col gap-2">
          {dayPlans.map((item) => (
            <PlanRow key={item.id} item={item} units={units} />
          ))}
        </ul>
        {dayActs.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1 text-sm text-muted">
            {dayActs.map((a) => (
              <li key={a.id}>
                Logged {a.name} · {formatDistance(a.distanceM, units, a.sport)}
              </li>
            ))}
          </ul>
        )}
        {dayLifts.length > 0 && (
          <ul className="mt-1 flex flex-col gap-1 text-sm text-muted">
            {dayLifts.map((w) => (
              <li key={w.id}>
                Lifted {w.name} · {w.sets.length} sets
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-xs tracking-widest text-faint uppercase">Add</p>
          <div className="flex flex-wrap gap-2">
            {program.days.map((day) => (
              <button
                key={day.id}
                type="button"
                onClick={() =>
                  state.addPlan({
                    date: selected,
                    kind: "lift",
                    title: day.name,
                    detail: day.focus,
                    sport: null,
                    templateId: day.id,
                    distanceM: null,
                    durationMin: 60,
                  })
                }
                className="h-10 rounded-full bg-raised px-3 text-sm text-muted"
              >
                {day.name}
              </button>
            ))}
            {SESSION_LIBRARY.map((session) => (
              <button
                key={session.id}
                type="button"
                onClick={() =>
                  state.addPlan({
                    date: selected,
                    kind: "endurance",
                    title: session.title,
                    detail: session.detail,
                    sport: session.sport,
                    templateId: null,
                    distanceM: session.distanceM,
                    durationMin: session.durationMin,
                  })
                }
                className="h-10 rounded-full bg-raised px-3 text-sm text-muted"
              >
                {session.title}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                state.addPlan({
                  date: selected,
                  kind: "rest",
                  title: "Rest",
                  detail: "Walk if you want. No quality.",
                  sport: null,
                  templateId: null,
                  distanceM: null,
                  durationMin: null,
                })
              }
              className="h-10 rounded-full bg-raised px-3 text-sm text-muted"
            >
              Rest
            </button>
            <button type="button" onClick={() => setCustom(true)} className="h-10 rounded-full bg-raised px-3 text-sm text-primary">
              Custom
            </button>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <SectionLabel>Races</SectionLabel>
          <button type="button" onClick={() => setRaceOpen(true)} className="text-sm text-primary">
            Add
          </button>
        </div>
        {upcoming.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No race on the board. A date makes the week mean something.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {upcoming.map((race) => {
              const days = daysBetween(today, race.date);
              return (
                <li key={race.id} className="rounded-4xl border border-border bg-surface p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-display text-2xl">{race.name}</h2>
                    <span className="text-xs tracking-widest text-primary uppercase">{race.priority}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {formatDay(race.date, "long")} · {SPORT_LABEL[race.sport]} · {formatDistance(race.distanceM, units, race.sport)}
                  </p>
                  <p className="mt-1 font-display text-3xl tabular-nums">
                    {days > 0 ? `${days}d` : days === 0 ? "Today" : `${Math.abs(days)}d ago`}
                    {race.goalSec ? <span className="ml-2 font-sans text-base text-muted">goal {formatHms(race.goalSec)}</span> : null}
                  </p>
                  {race.note && <p className="mt-2 text-sm text-muted">{race.note}</p>}
                  <button type="button" onClick={() => state.removeRace(race.id)} className="mt-3 text-xs text-faint">
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <button type="button" onClick={() => state.setTab("progress")} className="press h-12 rounded-full border border-border text-sm text-muted">
        Strength, body, and the long line
      </button>

      <CustomSheet open={custom} date={selected} onClose={() => setCustom(false)} />
      <RaceSheet open={raceOpen} onClose={() => setRaceOpen(false)} />
    </div>
  );
}

function monthTitle(cursor: string): string {
  const [y, m] = cursor.split("-").map(Number);
  return new Date(y || 1970, (m || 1) - 1, 1, 12).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function daysBetween(from: string, to: string): number {
  const a = from.split("-").map(Number);
  const b = to.split("-").map(Number);
  return Math.round((Date.UTC(b[0] || 1970, (b[1] || 1) - 1, b[2] || 1) - Date.UTC(a[0] || 1970, (a[1] || 1) - 1, a[2] || 1)) / 86400000);
}

function Meter({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-4xl border border-border bg-surface p-3">
      <p className="text-xs tracking-widest text-faint uppercase">{label}</p>
      <p className="mt-1 font-display text-3xl tabular-nums">{value}</p>
      <p className="text-xs text-muted">{hint}</p>
    </div>
  );
}

function WeekFields() {
  const units = useEmber((s) => s.profile.units);
  const targets = useEmber((s) => s.weekTargets);
  const setWeekTargets = useEmber((s) => s.setWeekTargets);
  const [run, setRun] = useState(() => trimNum(displayDistance(targets.runM, units, "run")));
  const [ride, setRide] = useState(() => trimNum(displayDistance(targets.rideM, units, "ride")));
  const [lifts, setLifts] = useState(String(targets.liftSessions));
  return (
    <div className="grid grid-cols-3 gap-2">
      <Field
        label={distanceUnit(units, "run")}
        value={run}
        inputMode="decimal"
        onChange={(value) => {
          setRun(value);
          const n = parseNum(value);
          if (n != null) setWeekTargets({ runM: Math.round(metersFrom(n, units, "run")) });
        }}
      />
      <Field
        label={distanceUnit(units, "ride")}
        value={ride}
        inputMode="decimal"
        onChange={(value) => {
          setRide(value);
          const n = parseNum(value);
          if (n != null) setWeekTargets({ rideM: Math.round(metersFrom(n, units, "ride")) });
        }}
      />
      <Field
        label="Lifts"
        value={lifts}
        inputMode="numeric"
        onChange={(value) => {
          setLifts(value);
          const n = parseNum(value);
          if (n != null) setWeekTargets({ liftSessions: Math.max(0, Math.round(n)) });
        }}
      />
    </div>
  );
}

function PlanRow({ item, units }: { item: PlanItem; units: "lb" | "kg" }) {
  const togglePlan = useEmber((s) => s.togglePlan);
  const removePlan = useEmber((s) => s.removePlan);
  const startWorkout = useEmber((s) => s.startWorkout);
  const openRecord = useEmber((s) => s.openRecord);
  const openComposer = useEmber((s) => s.openComposer);
  const programId = useEmber((s) => s.programId);
  const program = getProgram(programId);
  return (
    <li className={cn("rounded-4xl border p-4", item.done ? "border-primary bg-primary-soft" : "border-border bg-surface")}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-2xl">{item.title}</h3>
        <span className="text-xs tracking-widest text-faint uppercase">{item.kind}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{item.detail}</p>
      {item.kind === "endurance" && item.sport && (
        <p className="mt-1 text-xs text-faint tabular-nums">
          {SPORT_LABEL[item.sport]}
          {item.distanceM ? ` · ${formatDistance(item.distanceM, units, item.sport)}` : ""}
          {item.durationMin ? ` · ${item.durationMin} min` : ""}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => togglePlan(item.id)} className="h-10 rounded-full bg-raised px-4 text-sm">
          {item.done ? "Undo" : "Mark done"}
        </button>
        {item.kind === "lift" && (
          <button
            type="button"
            onClick={() => {
              const day = program.days.find((d) => d.id === item.templateId);
              startWorkout(
                day ? day.id : null,
                item.title,
                day ? day.exercises.map((e) => e.exerciseId) : [],
              );
            }}
            className="press h-11 rounded-full border border-border px-4"
          >
            Start lift
          </button>
        )}
        {item.kind === "endurance" && item.sport && !item.done && (item.sport === "run" || item.sport === "walk" || item.sport === "ride" || item.sport === "hike") && (
          <button type="button" onClick={() => openRecord(item.sport ?? "run")} className="press h-11 rounded-full border border-border px-4">
            Start GPS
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
            className="press h-11 rounded-full border border-border px-4"
          >
            Log it
          </button>
        )}
        <button type="button" onClick={() => removePlan(item.id)} className="h-10 px-2 text-sm text-faint">
          Remove
        </button>
      </div>
    </li>
  );
}

function CustomSheet({ open, date, onClose }: { open: boolean; date: string; onClose: () => void }) {
  const addPlan = useEmber((s) => s.addPlan);
  const units = useEmber((s) => s.profile.units);
  const [kind, setKind] = useState<PlanKind>("endurance");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [sport, setSport] = useState<Sport>("run");
  const [distance, setDistance] = useState("");
  const [minutes, setMinutes] = useState("");
  const [nameBad, setNameBad] = useState(false);
  const [shake, setShake] = useState(0);
  return (
    <Sheet open={open} title="Custom session" onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) {
            setNameBad(true);
            setShake((n) => n + 1);
            toast("Give it a name.");
            return;
          }
          const dist = parseNum(distance);
          const mins = parseNum(minutes);
          addPlan({
            date,
            kind,
            title,
            detail: detail.trim() || (kind === "rest" ? "Rest." : "As written."),
            sport: kind === "endurance" ? sport : null,
            templateId: null,
            distanceM: kind === "endurance" && dist != null ? Math.round(metersFrom(dist, units, sport)) : null,
            durationMin: mins != null ? Math.round(mins) : null,
          });
          setTitle("");
          setDetail("");
          setDistance("");
          setMinutes("");
          onClose();
        }}
      >
        <div className="grid grid-cols-3 gap-2">
          {(["lift", "endurance", "rest"] as PlanKind[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setKind(item)}
              className={cn("h-11 rounded-full text-sm capitalize", kind === item ? "bg-raised text-primary" : "bg-raised text-muted")}
            >
              {item}
            </button>
          ))}
        </div>
        <Field
          label="Name"
          value={title}
          invalid={nameBad}
          shake={shake}
          onChange={(value) => {
            setTitle(value);
            if (value.trim()) setNameBad(false);
          }}
          placeholder="Hill strides"
        />
        <Field label="Note" value={detail} onChange={setDetail} placeholder="What “done” looks like" />
        {kind === "endurance" && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {SPORTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSport(item)}
                  className={cn("h-10 rounded-full text-sm", sport === item ? "bg-raised text-primary" : "bg-raised text-muted")}
                >
                  {SPORT_LABEL[item]}
                </button>
              ))}
            </div>
            <Field label={`Distance (${distanceUnit(units, sport)})`} value={distance} onChange={setDistance} inputMode="decimal" />
          </>
        )}
        {kind !== "rest" && <Field label="Minutes" value={minutes} onChange={setMinutes} inputMode="numeric" />}
        <PrimaryButton type="submit">Add to {formatDay(date, "tiny")}</PrimaryButton>
      </form>
    </Sheet>
  );
}

function RaceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const addRace = useEmber((s) => s.addRace);
  const units = useEmber((s) => s.profile.units);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [sport, setSport] = useState<Sport>("run");
  const [distance, setDistance] = useState("");
  const [goal, setGoal] = useState("");
  const [priority, setPriority] = useState<RacePriority>("A");
  const [note, setNote] = useState("");
  const [bad, setBad] = useState({ name: false, date: false, distance: false });
  const [shake, setShake] = useState(0);
  return (
    <Sheet open={open} title="Add a race" onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const dist = parseNum(distance);
          if (!name.trim() || !date || dist == null || dist <= 0) {
            setBad({
              name: !name.trim(),
              date: !date,
              distance: dist == null || dist <= 0,
            });
            setShake((n) => n + 1);
            toast("Need a name, a date, and a distance.");
            return;
          }
          const goalSec = goal.trim().includes(":")
            ? goal.split(":").reduce((sum, part) => sum * 60 + (Number(part) || 0), 0)
            : parseNum(goal) != null
              ? Math.round((parseNum(goal) ?? 0) * 60)
              : null;
          addRace({
            name,
            date,
            sport,
            distanceM: Math.round(metersFrom(dist, units, sport)),
            goalSec: goalSec && goalSec > 0 ? goalSec : null,
            priority,
            note: note.trim(),
          });
          setName("");
          setDistance("");
          setGoal("");
          setNote("");
          onClose();
        }}
      >
        <Field
          label="Name"
          value={name}
          invalid={bad.name}
          shake={shake}
          onChange={(value) => {
            setName(value);
            if (value.trim()) setBad((prev) => ({ ...prev, name: false }));
          }}
          placeholder="Harbor Half"
        />
        <label className="block">
          <span className="ember-label mb-1.5 block text-xs tracking-wide text-faint uppercase">Date</span>
          <input
            key={shake}
            type="date"
            value={date}
            aria-invalid={bad.date || undefined}
            onChange={(e) => {
              setDate(e.target.value);
              if (e.target.value) setBad((prev) => ({ ...prev, date: false }));
            }}
            className={cn(
              "h-12 w-full rounded-2xl border bg-raised px-3 text-base text-fg outline-none",
              bad.date ? "border-danger ember-shake" : "border-border",
            )}
          />
        </label>
        <div className="grid grid-cols-3 gap-2">
          {SPORTS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSport(item)}
              className={cn("h-10 rounded-full text-sm", sport === item ? "bg-raised text-primary" : "bg-raised text-muted")}
            >
              {SPORT_LABEL[item]}
            </button>
          ))}
        </div>
        <Field
          label={`Distance (${distanceUnit(units, sport)})`}
          value={distance}
          invalid={bad.distance}
          shake={shake}
          onChange={(value) => {
            setDistance(value);
            const n = parseNum(value);
            if (n != null && n > 0) setBad((prev) => ({ ...prev, distance: false }));
          }}
          inputMode="decimal"
          placeholder="13.1"
        />
        <Field label="Goal time (h:mm:ss)" value={goal} onChange={setGoal} placeholder="1:35:00" />
        <div className="grid grid-cols-3 gap-2">
          {(["A", "B", "C"] as RacePriority[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPriority(item)}
              className={cn("h-11 rounded-full text-sm", priority === item ? "bg-raised text-primary" : "bg-raised text-muted")}
            >
              {item} race
            </button>
          ))}
        </div>
        <Field label="Note" value={note} onChange={setNote} placeholder="Even through mile 10" />
        <PrimaryButton type="submit">Save race</PrimaryButton>
      </form>
    </Sheet>
  );
}
