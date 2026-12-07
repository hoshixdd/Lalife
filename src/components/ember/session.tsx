import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { PATTERNS } from "@/lib/ember/catalog";
import { formatClock, trimNum } from "@/lib/ember/dates";
import { bestSet, exerciseById, getProgram, isPr } from "@/lib/ember/metrics";
import { plateLine } from "@/lib/ember/adapt";
import { useEmber } from "@/lib/ember/store";
import type { Pattern } from "@/lib/ember/types";
import { cn } from "@/lib/cn";
import { Field, PrimaryButton, Sheet } from "./bits";

export function Session() {
  const workout = useEmber((s) => s.workouts.find((w) => !w.finishedAt));
  const workouts = useEmber((s) => s.workouts);
  const exercises = useEmber((s) => s.exercises);
  const units = useEmber((s) => s.profile.units);
  const programId = useEmber((s) => s.programId);
  const rest = useEmber((s) => s.rest);
  const restSeconds = useEmber((s) => s.restSeconds);
  const closeSession = useEmber((s) => s.closeSession);
  const logSet = useEmber((s) => s.logSet);
  const updateSet = useEmber((s) => s.updateSet);
  const removeSet = useEmber((s) => s.removeSet);
  const setNotes = useEmber((s) => s.setNotes);
  const finishWorkout = useEmber((s) => s.finishWorkout);
  const discardWorkout = useEmber((s) => s.discardWorkout);
  const addExerciseToActive = useEmber((s) => s.addExerciseToActive);
  const removeExerciseFromActive = useEmber((s) => s.removeExerciseFromActive);
  const addExercise = useEmber((s) => s.addExercise);
  const linkWithNext = useEmber((s) => s.linkWithNext);
  const bumps = useEmber((s) => s.bumps);
  const plans = useEmber((s) => s.plans);
  const setRestSeconds = useEmber((s) => s.setRestSeconds);
  const bumpRest = useEmber((s) => s.bumpRest);
  const clearRest = useEmber((s) => s.clearRest);
  const [now, setNow] = useState(() => Date.now());
  const [picker, setPicker] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  if (!workout) return null;

  const program = getProgram(programId);
  const template = program.days.find((d) => d.id === workout.templateId);
  const elapsed = now - workout.startedAt;
  const remain = rest ? rest.endsAt - now : 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="safe-top glass glass-fill mx-3 mt-2 flex items-center gap-2 rounded-full px-2 py-1">
        <button
          type="button"
          onClick={closeSession}
          aria-label="Back"
          className="press flex size-11 items-center justify-center rounded-full text-muted"
        >
          <ChevronLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl">{workout.name}</h1>
          <p className="text-xs text-faint tabular-nums">{formatClock(elapsed)}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            const count = workout.sets.length;
            finishWorkout();
            toast(count ? "Session saved." : "Empty session discarded.");
          }}
          className="press h-11 rounded-full bg-primary px-4 text-sm font-medium text-primary-fg"
        >
          Finish
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mb-4 flex flex-wrap gap-2">
          {[60, 90, 120, 180].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setRestSeconds(sec)}
              className={cn(
                "h-9 rounded-full px-3 text-xs tabular-nums",
                restSeconds === sec ? "bg-raised text-primary" : "bg-raised text-muted",
              )}
            >
              {sec}s rest
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          {plans.some((item) => item.date === workout.date && item.short) && (
            <p className="text-muted">Short day. Stop one set before the aim.</p>
          )}
          {sessionGroups(workout.exerciseIds, workout.pairs).map((group) => (
            <div key={group.join("-")} className={cn(group.length > 1 && "flex flex-col gap-2 rounded-[28px] bg-raised p-2")}>
              {group.length > 1 && <p className="ember-label px-2 pt-1">Superset · rest after the pair</p>}
              {group.map((id) => {
                const exercise = exerciseById(exercises, id);
                const plan = template?.exercises.find((e) => e.exerciseId === id);
                const previous = bestSet(
                  workouts.filter((w) => w.finishedAt),
                  id,
                );
                const logged = workout.sets.filter((s) => s.exerciseId === id);
                const bump = bumps[id] ?? 0;
                const grouped = (workout.pairs ?? []).some((group) => group.includes(id) && group.length > 1);
                const nextId = workout.exerciseIds[workout.exerciseIds.indexOf(id) + 1];
                return (
                  <ExerciseBlock
                    key={id}
                    name={exercise?.name ?? "Lift"}
                    muscle={exercise?.muscle ?? ""}
                    plan={plan ? `${plan.sets} × ${plan.reps}` : ""}
                    restNote={plan?.restSec ? `${plan.restSec}s rest` : ""}
                    warmupNote={plan?.warmupSets ? `${plan.warmupSets} warm-up sets` : ""}
                    previous={previous ? `${trimNum(previous.weight)} × ${previous.reps}` : ""}
                    bump={logged.length === 0 ? bump : 0}
                    units={units}
                    sets={logged.map((s) => ({
                      ...s,
                      pr: !s.warmup && isPr(workouts, id, s.weight, s.reps, s.id),
                    }))}
                    seedWeight={logged.at(-1)?.weight ?? (previous ? previous.weight + (logged.length === 0 ? bump : 0) : 0)}
                    seedReps={logged.at(-1)?.reps ?? previous?.reps ?? 5}
                    pairLabel={grouped ? "Unpair" : nextId ? "Superset with next" : ""}
                    onPair={grouped || nextId ? () => linkWithNext(id) : undefined}
                    onLog={(weight, reps, kind) => {
                      const pr = logSet(id, weight, reps, kind);
                      if (pr) toast(`PR · ${exercise?.name ?? "Lift"}`);
                    }}
                    onUpdate={updateSet}
                    onRemove={removeSet}
                    onRemoveExercise={() => removeExerciseFromActive(id)}
                  />
                );
              })}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPicker(true)}
          className="press mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border text-sm text-fg"
        >
          <Plus className="size-5" strokeWidth={1.75} />
          Add exercise
        </button>

        <label className="mt-4 block">
          <span className="mb-1.5 block text-xs tracking-wide text-faint uppercase">Notes</span>
          <textarea
            value={workout.notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="What should tomorrow-you remember?"
            className="w-full rounded-2xl border border-border bg-surface px-3 py-3 text-base outline-none placeholder:text-faint"
          />
        </label>

        <button
          type="button"
          onClick={() => {
            if (!confirmDiscard) {
              setConfirmDiscard(true);
              return;
            }
            discardWorkout();
            toast("Session discarded.");
          }}
          className="mt-4 mb-2 text-sm text-faint"
        >
          {confirmDiscard ? "Tap again to discard" : "Discard session"}
        </button>
      </div>

      <footer className="safe-bottom border-t border-border bg-bg px-4 py-3">
        {rest && remain > 0 ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs tracking-widest text-faint uppercase">Rest</p>
              <p className="font-display text-3xl tabular-nums">{formatClock(remain)}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => bumpRest(15)} className="press h-11 rounded-full bg-raised px-4 text-sm">
                +15s
              </button>
              <button type="button" onClick={clearRest} className="press h-11 rounded-full border border-border px-4 text-fg">
                Skip
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">
            {rest && remain <= 0 ? "Rest’s up. Log the next set." : "Log a set and the rest timer starts."}
          </p>
        )}
      </footer>

      <Picker
        open={picker}
        onClose={() => setPicker(false)}
        existing={workout.exerciseIds}
        onPick={(id) => {
          addExerciseToActive(id);
        }}
        onCreate={(input) => {
          const id = addExercise(input);
          if (id) addExerciseToActive(id);
        }}
      />
    </div>
  );
}

function sessionGroups(ids: string[], pairs: string[][] | undefined): string[][] {
  const used = new Set<string>();
  const groups: string[][] = [];
  for (const id of ids) {
    if (used.has(id)) continue;
    const found = (pairs ?? []).find((group) => group.includes(id));
    const members = (found ?? [id]).filter((item) => ids.includes(item));
    members.forEach((item) => used.add(item));
    groups.push(members.length > 0 ? members : [id]);
  }
  return groups;
}

function ExerciseBlock({
  name,
  muscle,
  plan,
  restNote,
  warmupNote,
  previous,
  bump,
  units,
  sets,
  seedWeight,
  seedReps,
  pairLabel,
  onPair,
  onLog,
  onUpdate,
  onRemove,
  onRemoveExercise,
}: {
  name: string;
  muscle: string;
  plan: string;
  restNote: string;
  warmupNote: string;
  previous: string;
  bump: number;
  units: "lb" | "kg";
  sets: { id: string; weight: number; reps: number; pr: boolean; warmup?: boolean }[];
  seedWeight: number;
  seedReps: number;
  pairLabel: string;
  onPair?: () => void;
  onLog: (weight: number, reps: number, kind: "work" | "warmup") => void;
  onUpdate: (id: string, patch: { weight?: number; reps?: number }) => void;
  onRemove: (id: string) => void;
  onRemoveExercise: () => void;
}) {
  const [weight, setWeight] = useState(seedWeight ? String(seedWeight) : "");
  const [reps, setReps] = useState(seedReps ? String(seedReps) : "");
  const [repsBad, setRepsBad] = useState(false);
  const [repsShake, setRepsShake] = useState(0);
  const repsRef = useRef<HTMLInputElement>(null);
  const commit = (kind: "work" | "warmup") => {
    const w = Number(weight);
    const r = Math.round(Number(reps));
    if (!Number.isFinite(r) || r <= 0) {
      setRepsBad(true);
      setRepsShake((n) => n + 1);
      toast("Need at least one rep.");
      return;
    }
    onLog(Number.isFinite(w) ? Math.max(0, w) : 0, r, kind);
  };

  useEffect(() => {
    const el = repsRef.current;
    if (!el || !repsShake) return;
    el.classList.remove("ember-shake");
    void el.offsetWidth;
    el.classList.add("ember-shake");
  }, [repsShake]);

  return (
    <section className="rounded-4xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">{name}</h2>
          <p className="text-sm text-muted">{muscle}</p>
          {(plan || restNote || warmupNote) && (
            <p className="text-sm text-muted">
              {plan ? `Aim ${plan}` : ""}
              {restNote ? `${plan ? " · " : ""}${restNote}` : ""}
              {warmupNote ? `${plan || restNote ? " · " : ""}${warmupNote}` : ""}
            </p>
          )}
          {previous ? <p className="text-sm text-muted">Last best {previous}</p> : null}
          {bump > 0 && <p className="mt-1 text-sm text-primary">Add {trimNum(bump)} {units} from the last mark.</p>}
          {pairLabel && onPair && (
            <button type="button" onClick={onPair} className="press mt-2 h-10 text-sm text-primary">
              {pairLabel}
            </button>
          )}
        </div>
        <button type="button" aria-label={`Remove ${name}`} onClick={onRemoveExercise} className="text-faint">
          <X className="size-5" strokeWidth={1.75} />
        </button>
      </div>

      {sets.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {sets.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2">
              <span className="w-5 text-xs text-faint tabular-nums">{i + 1}</span>
              <input
                inputMode="decimal"
                value={s.weight}
                aria-label={`${name} set ${i + 1} weight`}
                onChange={(e) => onUpdate(s.id, { weight: Number(e.target.value) || 0 })}
                className="h-11 w-full rounded-xl bg-raised px-2 text-center text-base tabular-nums outline-none"
              />
              <span className="text-faint">×</span>
              <input
                inputMode="numeric"
                value={s.reps}
                aria-label={`${name} set ${i + 1} reps`}
                onChange={(e) => onUpdate(s.id, { reps: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                className="h-11 w-20 rounded-xl bg-raised px-2 text-center text-base tabular-nums outline-none"
              />
              {s.warmup ? <span className="text-xs text-muted">Warm-up</span> : s.pr && <span className="text-xs text-primary">PR</span>}
              <button type="button" aria-label={`Delete set ${i + 1}`} onClick={() => onRemove(s.id)} className="text-faint">
                <X className="size-5" strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2">
        <label>
          <span className="mb-1 block text-xs text-faint">{units}</span>
          <input
            inputMode="decimal"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="h-12 w-full rounded-2xl border border-border bg-bg px-3 text-center text-base tabular-nums outline-none"
          />
        </label>
        <label>
          <span className="mb-1 block text-xs text-faint">Reps</span>
          <input
            ref={repsRef}
            inputMode="numeric"
            value={reps}
            aria-invalid={repsBad || undefined}
            onChange={(e) => {
              setReps(e.target.value);
              if (Math.round(Number(e.target.value)) > 0) setRepsBad(false);
            }}
            className={cn(
              "h-12 w-full rounded-2xl border bg-bg px-3 text-center text-base tabular-nums outline-none",
              repsBad ? "border-danger" : "border-border",
            )}
          />
        </label>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => commit("warmup")}
          className="press h-12 rounded-2xl border border-border text-sm text-muted"
        >
          Warm-up
        </button>
        <button
          type="button"
          onClick={() => commit("work")}
          className="press h-12 rounded-2xl border border-border bg-raised font-medium text-fg"
        >
          Log
        </button>
      </div>
      {plateLine(Number(weight), units) ? <p className="mt-2 text-sm text-muted">{plateLine(Number(weight), units)}</p> : null}
      <p className="mt-2 text-sm text-faint">Warm-up sets do not count as a mark. Use 0 {units} for bodyweight.</p>
    </section>
  );
}

function Picker({
  open,
  onClose,
  existing,
  onPick,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  existing: string[];
  onPick: (id: string) => void;
  onCreate: (input: { name: string; muscle: string; pattern: Pattern }) => void;
}) {
  const exercises = useEmber((s) => s.exercises);
  const [q, setQ] = useState("");
  const [pattern, setPattern] = useState<Pattern | "all">("all");
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("");
  const [customPattern, setCustomPattern] = useState<Pattern>("push");
  const [nameBad, setNameBad] = useState(false);
  const [nameShake, setNameShake] = useState(0);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return exercises.filter((e) => {
      if (pattern !== "all" && e.pattern !== pattern) return false;
      if (!query) return true;
      return e.name.toLowerCase().includes(query) || e.muscle.toLowerCase().includes(query);
    });
  }, [exercises, q, pattern]);

  return (
    <Sheet open={open} title="Add a lift" onClose={onClose}>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search"
        className="mb-3 h-12 w-full rounded-2xl border border-border bg-raised px-3 text-base outline-none placeholder:text-faint"
      />
      <div className="mb-3 flex gap-2 overflow-x-auto">
        <FilterChip active={pattern === "all"} onClick={() => setPattern("all")}>
          All
        </FilterChip>
        {PATTERNS.map((p) => (
          <FilterChip key={p.id} active={pattern === p.id} onClick={() => setPattern(p.id)}>
            {p.label}
          </FilterChip>
        ))}
      </div>
      <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
        {list.map((e) => {
          const added = existing.includes(e.id);
          return (
            <li key={e.id}>
              <button
                type="button"
                disabled={added}
                onClick={() => onPick(e.id)}
                className="flex h-12 w-full items-center justify-between rounded-2xl px-2 text-left disabled:opacity-40"
              >
                <span>
                  <span className="block text-sm">{e.name}</span>
                  <span className="text-xs text-faint">{e.muscle}</span>
                </span>
                <span className="text-xs text-primary">{added ? "Added" : "Add"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <form
        className="mt-4 flex flex-col gap-3 border-t border-border pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) {
            setNameBad(true);
            setNameShake((n) => n + 1);
            toast("Give the exercise a name.");
            return;
          }
          onCreate({ name, muscle, pattern: customPattern });
          setName("");
          setMuscle("");
        }}
      >
        <p className="text-xs tracking-widest text-faint uppercase">Not in the list</p>
        <Field
          label="Name"
          value={name}
          invalid={nameBad}
          shake={nameShake}
          onChange={(value) => {
            setName(value);
            if (value.trim()) setNameBad(false);
          }}
        />
        <Field label="Muscle" value={muscle} onChange={setMuscle} placeholder="Optional" />
        <div className="flex flex-wrap gap-2">
          {PATTERNS.map((p) => (
            <FilterChip key={p.id} active={customPattern === p.id} onClick={() => setCustomPattern(p.id)}>
              {p.label}
            </FilterChip>
          ))}
        </div>
        <PrimaryButton type="submit">Create and add</PrimaryButton>
      </form>
    </Sheet>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-9 shrink-0 rounded-full px-3 text-xs",
        active ? "bg-raised text-primary" : "bg-raised text-muted",
      )}
    >
      {children}
    </button>
  );
}
