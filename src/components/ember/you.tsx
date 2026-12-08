import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { GOAL_LABEL, PROGRAMS, TARGETS_BY_GOAL } from "@/lib/ember/catalog";
import { dayKey } from "@/lib/ember/dates";
import { setSoundOn, soundOn } from "@/lib/ember/delight";
import { prBoard, streak } from "@/lib/ember/metrics";
import { useEmber } from "@/lib/ember/store";
import type { DataSlice, Goal, Habit, Unit } from "@/lib/ember/types";
import { cn } from "@/lib/cn";
import { Card, Field, Flame, PrimaryButton, SectionLabel } from "./bits";
import { BodySheet, CheckInSheet } from "./sheets";

export function You() {
  const state = useEmber();
  const fileRef = useRef<HTMLInputElement>(null);
  const [checkOpen, setCheckOpen] = useState(false);
  const [bodyOpen, setBodyOpen] = useState(false);
  const [habitName, setHabitName] = useState("");
  const [habitKind, setHabitKind] = useState<Habit["kind"]>("check");
  const [habitTarget, setHabitTarget] = useState("1");
  const [backupOpen, setBackupOpen] = useState(false);
  const [pastedBackup, setPastedBackup] = useState("");
  const [confirmFresh, setConfirmFresh] = useState(false);
  const [habitBad, setHabitBad] = useState(false);
  const [habitShake, setHabitShake] = useState(0);
  const [backupBad, setBackupBad] = useState(false);
  const [backupShake, setBackupShake] = useState(0);
  const backupRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = backupRef.current;
    if (!el || !backupShake) return;
    el.classList.remove("ember-shake");
    void el.offsetWidth;
    el.classList.add("ember-shake");
  }, [backupShake]);

  const rawName = state.profile.name.trim();
  const initials = (rawName || "You")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const today = dayKey();
  const run = streak(state.habits, state.habitLogs, state.workouts, today);
  const sessions = state.workouts.filter((w) => w.finishedAt).length;
  const marks = prBoard(state.workouts, state.exercises).length;

  if (backupOpen) {
    return (
      <div className="flex flex-col gap-6 px-4 pt-5 pb-8">
        <button type="button" onClick={() => setBackupOpen(false)} className="press h-11 self-start font-medium text-primary">
          Back
        </button>
        <h1>Backup</h1>
        <p className="text-muted">The file stays on this phone until you move it yourself.</p>
        <Card className="flex flex-col gap-2">
          <button type="button" onClick={exportBackup} className="press h-12 rounded-full bg-raised text-sm">
            Download backup
          </button>
          <button type="button" onClick={() => void shareBackup()} className="press h-12 rounded-full bg-raised text-sm">Share backup file</button>
          <button type="button" onClick={() => void copyBackup()} className="press h-12 rounded-full bg-raised text-sm">Copy backup text</button>
          <button
            ref={backupRef}
            type="button"
            onClick={() => fileRef.current?.click()}
            className={cn("press h-12 rounded-full bg-raised text-sm", backupBad && "text-danger")}
          >
            Restore backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              void restoreBackup(file).then((result) => {
                if (result === "ok") {
                  setBackupBad(false);
                  setBackupOpen(false);
                  return;
                }
                setBackupBad(true);
                setBackupShake((n) => n + 1);
              });
            }}
          />
          <details className="task-tools-disclosure"><summary>Restore from pasted text</summary><form className="mt-3 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void restoreBackup(new File([pastedBackup], "backup.json", { type: "application/json" })).then((result) => { if (result === "ok") { setPastedBackup(""); setBackupOpen(false); } }); }}><label className="task-field"><span>Backup JSON</span><textarea rows={5} value={pastedBackup} onChange={(e) => setPastedBackup(e.target.value)} /></label><p className="text-sm text-muted">Restoring replaces the logs on this browser. Download a backup first if you want to keep them.</p><button type="submit" disabled={!pastedBackup.trim()} className="task-small-action">Restore pasted backup</button></form></details>
          <button type="button" onClick={() => state.loadSample()} className="h-11 text-sm text-muted">
            Reload the sample month
          </button>
          <button
            type="button"
            onClick={() => {
              if (!confirmFresh) {
                setConfirmFresh(true);
                return;
              }
              state.startFresh({
                name: state.profile.name,
                units: state.profile.units,
                goal: state.profile.goal,
                intention: state.profile.intention,
              });
              setConfirmFresh(false);
              setBackupOpen(false);
              toast("Started fresh.");
            }}
            className="h-11 text-sm text-faint"
          >
            {confirmFresh ? "Tap again to erase logs" : "Erase logs and start fresh"}
          </button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 px-4 pt-6 pb-8">
      <header>
        <h1>You</h1>
        <p className="ember-label mt-1">On this phone</p>
      </header>
      <div className="ember-hero relative overflow-hidden rounded-[28px]">
        <span
          className="pointer-events-none absolute -top-10 -right-8 size-44 rounded-full opacity-80 blur-3xl"
          style={{ background: "color-mix(in srgb, var(--tint, var(--color-primary)) 75%, white)" }}
          aria-hidden="true"
        />
        <span className="pointer-events-none absolute -bottom-12 -left-8 size-40 rounded-full bg-[var(--color-move)] opacity-35 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-center gap-4">
          <span className="grid size-20 place-items-center rounded-full bg-surface/80 text-3xl font-semibold shadow-sm backdrop-blur-md" aria-hidden="true">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[1.35rem] leading-tight font-bold tracking-tight">{rawName || "Your setup"}</p>
            <p className="mt-1.5 text-sm leading-snug text-muted">Logs stay on this phone.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-3">
        <div className="ember-fire col-span-3 flex flex-col items-center rounded-[28px] px-4 py-6 text-center">
          <Flame days={run} />
          <p className="hero-num mt-3">
            {run}
            <span className="hero-unit">days</span>
          </p>
          <p className="mt-3 text-sm font-semibold tracking-tight">Keep it going.</p>
        </div>
        <div className="col-span-2 flex flex-col gap-2">
          <StatChip label="Sessions" value={String(sessions)} />
          <StatChip label="Marks" value={String(marks)} />
        </div>
      </div>

      {state.usingSample && (
        <Card>
          <p>You’re still looking at Alex’s sample month.</p>
          <button type="button" onClick={() => state.setTab("today")} className="press mt-3 h-11 text-primary">
            Make it mine
          </button>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setCheckOpen(true)} className="press ember-card h-16 rounded-3xl text-sm">
          Today’s check-in
        </button>
        <button type="button" onClick={() => setBodyOpen(true)} className="press ember-card h-16 rounded-3xl text-sm">
          Log body
        </button>
        <SoundRow />
        <button type="button" onClick={() => setBackupOpen(true)} className="press ember-card h-16 rounded-3xl px-3 text-left text-sm">
          <span className="block font-medium">Backup</span>
          <span className="text-muted">Download or restore</span>
        </button>
      </div>

      <Card className="flex flex-col gap-3">
        <SectionLabel>Profile</SectionLabel>
        <Field label="Name" value={state.profile.name} onChange={(name) => state.setProfile({ name })} />
        <Field
          label="Line to keep"
          value={state.profile.intention}
          onChange={(intention) => state.setProfile({ intention })}
        />
        <div>
          <p className="mb-1.5 text-xs tracking-wide text-faint uppercase">Units</p>
          <div className="grid grid-cols-2 rounded-full bg-raised p-1">
            {(["lb", "kg"] as Unit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => state.setUnits(u)}
                className={cn(
                  "ember-chip h-11 rounded-full text-sm",
                  state.profile.units === u ? "bg-surface text-primary" : "text-muted",
                )}
              >
                {u === "lb" ? "Pounds" : "Kilograms"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs tracking-wide text-faint uppercase">Focus</p>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(GOAL_LABEL) as Goal[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => state.setProfile({ goal: g })}
                className={cn(
                  "h-11 rounded-2xl border text-sm",
                  state.profile.goal === g ? "border-primary bg-primary-soft text-fg" : "border-border text-muted",
                )}
              >
                {GOAL_LABEL[g]}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <SectionLabel>Daily targets</SectionLabel>
        <div className="grid grid-cols-2 gap-2">
          <Num label="Calories" value={state.targets.kcal} onChange={(kcal) => state.setTargets({ kcal })} />
          <Num label="Protein g" value={state.targets.protein} onChange={(protein) => state.setTargets({ protein })} />
          <Num label="Carbs g" value={state.targets.carbs} onChange={(carbs) => state.setTargets({ carbs })} />
          <Num label="Fat g" value={state.targets.fat} onChange={(fat) => state.setTargets({ fat })} />
        </div>
        <button
          type="button"
          onClick={() => state.applyGoalTargets(state.profile.goal)}
          className="text-left text-sm text-primary"
        >
          Use suggested targets for {GOAL_LABEL[state.profile.goal].toLowerCase()} (
          {TARGETS_BY_GOAL[state.profile.goal].kcal} kcal)
        </button>
      </Card>

      <div>
        <SectionLabel>Program</SectionLabel>
        <div className="ember-noscroll ember-fade mt-3 flex gap-2 overflow-x-auto pe-8">
          {PROGRAMS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => state.setProgram(p.id)}
              className={cn(
                "press w-44 shrink-0 rounded-3xl border px-3 py-3 text-left",
                state.programId === p.id ? "border-primary bg-primary-soft" : "ember-card border-transparent",
              )}
            >
              <span className="block text-sm">{p.name}</span>
              <span className="text-xs text-muted">{p.blurb}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-faint">Switching programs doesn’t delete history.</p>
      </div>

      <Card>
        <SectionLabel>Rest default</SectionLabel>
        <div className="mt-3 flex gap-2">
          {[60, 90, 120, 180].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => state.setRestSeconds(sec)}
              className={cn(
                "h-11 flex-1 rounded-full text-sm tabular-nums",
                state.restSeconds === sec ? "bg-raised text-primary" : "bg-raised text-muted",
              )}
            >
              {sec}s
            </button>
          ))}
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <SectionLabel>Habits</SectionLabel>
        <ul className="flex flex-col gap-2">
          {state.habits.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3">
              <span className="text-sm">
                {h.name}
                <span className="text-faint">
                  {" "}
                  · {h.kind === "check" ? "check" : `${h.target} ${h.unit}`.trim()}
                </span>
              </span>
              <button type="button" onClick={() => state.removeHabit(h.id)} className="text-xs text-faint">
                Remove
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex flex-col gap-2 border-t border-border pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!habitName.trim()) {
              setHabitBad(true);
              setHabitShake((n) => n + 1);
              toast("Give the habit a name.");
              return;
            }
            const target = Math.max(1, Math.round(Number(habitTarget) || 1));
            state.addHabit({
              name: habitName,
              kind: habitKind,
              target: habitKind === "check" ? 1 : target,
              unit: habitKind === "check" ? "" : "times",
            });
            setHabitName("");
            setHabitTarget("1");
          }}
        >
          <Field
            label="New habit"
            value={habitName}
            invalid={habitBad}
            shake={habitShake}
            onChange={(value) => {
              setHabitName(value);
              if (value.trim()) setHabitBad(false);
            }}
            placeholder="Stretch at night"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setHabitKind("check")}
              className={cn("h-11 rounded-full text-sm", habitKind === "check" ? "bg-raised text-primary" : "bg-raised text-muted")}
            >
              Check
            </button>
            <button
              type="button"
              onClick={() => setHabitKind("count")}
              className={cn("h-11 rounded-full text-sm", habitKind === "count" ? "bg-raised text-primary" : "bg-raised text-muted")}
            >
              Count
            </button>
          </div>
          {habitKind === "count" && (
            <Field label="Daily target" value={habitTarget} onChange={setHabitTarget} inputMode="numeric" />
          )}
          <PrimaryButton type="submit">Add habit</PrimaryButton>
        </form>
      </Card>

      <Card>
        <SectionLabel>On your iPhone</SectionLabel>
        <p className="mt-2 text-sm text-muted">
          After you publish, open EMBER in Safari. Tap Share, then Add to Home Screen. It opens full screen, like an app you
          installed. Your logs stay on that phone.
        </p>
      </Card>

      <ThemeRow />

      <CheckInSheet open={checkOpen} onClose={() => setCheckOpen(false)} />
      <BodySheet open={bodyOpen} onClose={() => setBodyOpen(false)} />
    </div>
  );
}

function SoundRow() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(soundOn());
    const sync = () => setOn(soundOn());
    window.addEventListener("ember-sound", sync);
    return () => window.removeEventListener("ember-sound", sync);
  }, []);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setSoundOn(!on)}
      className="press ember-card flex h-16 flex-col items-start justify-center rounded-3xl px-3 text-left"
    >
      <span className="font-medium">Sounds</span>
      <span className="text-sm text-muted">{on ? "Chimes on" : "Quiet"}</span>
    </button>
  );
}

function ThemeRow() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
  }, []);
  const pick = (next: "light" | "dark") => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("ember-theme", next);
    } catch {
      /* private mode */
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#18251F" : "#F6F4EF");
  };
  return (
    <div className="ember-card flex items-center justify-between gap-3 rounded-3xl px-4 py-3">
      <div>
        <p className="font-medium">Appearance</p>
        <p className="text-sm text-muted">{theme === "dark" ? "Dark" : "Light"}</p>
      </div>
      <div className="grid grid-cols-2 rounded-full bg-raised p-1">
        {(["light", "dark"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => pick(id)}
            className={cn("h-11 rounded-full px-4 text-sm", theme === id ? "bg-surface text-primary" : "text-muted")}
          >
            {id === "light" ? "Light" : "Dark"}
          </button>
        ))}
      </div>
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="ember-card flex flex-1 flex-col justify-center rounded-3xl px-3 py-3 text-center">
      <p className="text-2xl leading-none font-bold tracking-tight tabular-nums">{value}</p>
      <p className="ember-label mt-2">{label}</p>
    </div>
  );
}

function Num({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs tracking-wide text-faint uppercase">{label}</span>
      <input
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value) || 0)))}
        className="h-12 w-full rounded-2xl border border-border bg-raised px-3 text-base tabular-nums outline-none"
      />
    </label>
  );
}

function sliceOf(): DataSlice {
  const s = useEmber.getState();
  return {
    tasks: s.tasks,
    taskLists: s.taskLists,
    focusHistory: s.focusHistory,
    usingSample: s.usingSample,
    profile: s.profile,
    targets: s.targets,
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
    weekTargets: s.weekTargets,
    experiments: s.experiments,
    bumps: s.bumps,
  };
}

async function shareBackup() {
  const file = new File([JSON.stringify(sliceOf(), null, 2)], "lalife-backup.json", { type: "application/json" });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Lalife backup" }); return; }
    exportBackup();
    toast("Backup downloaded. Move the file to your other device and restore it there.");
  } catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) toast("Sharing is unavailable here. Use Download backup instead."); }
}

async function copyBackup() {
  try { await navigator.clipboard.writeText(JSON.stringify(sliceOf())); toast("Backup copied. Paste it into Restore from pasted text on your other device."); }
  catch { toast("Copying is unavailable here. Use Download backup instead."); }
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(sliceOf(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ember-backup.json";
  a.click();
  URL.revokeObjectURL(url);
  toast("Backup downloaded.");
}

function isData(value: unknown): value is DataSlice {
  if (!value || typeof value !== "object") return false;
  const o = value as Record<string, unknown>;
  const profile = o.profile;
  if (!profile || typeof profile !== "object") return false;
  const p = profile as Record<string, unknown>;
  return (
    Array.isArray(o.workouts) &&
    Array.isArray(o.habits) &&
    Array.isArray(o.meals) &&
    Array.isArray(o.body) &&
    Array.isArray(o.checkins) &&
    Array.isArray(o.habitLogs) &&
    Array.isArray(o.exercises) &&
    typeof p.name === "string" &&
    (p.units === "lb" || p.units === "kg") &&
    o.targets != null &&
    typeof o.targets === "object"
  );
}

async function restoreBackup(file: File) {
  try {
    const parsed: unknown = JSON.parse(await file.text());
    if (!isData(parsed)) {
      toast("That file isn’t an EMBER backup.");
      return "bad";
    }
    useEmber.getState().importData(parsed);
    toast("Backup restored.");
    return "ok";
  } catch {
    toast("Couldn’t read that file.");
    return "bad";
  }
}
