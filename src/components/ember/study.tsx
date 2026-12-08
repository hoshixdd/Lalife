import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { dayKey, trimNum } from "@/lib/ember/dates";
import { askCoach } from "@/lib/ember/coach";
import { acwrBand, briefingOf, brzycki, buildLab, lombardi, oconner, paceSeconds, riegelTime, vdotOf, type LabInput, type LabReport } from "@/lib/ember/lab";
import { ALL_ON, argue, latestSoreness } from "@/lib/ember/argue";
import { epley, readiness } from "@/lib/ember/metrics";
import { useEmber } from "@/lib/ember/store";
import type { StudyLens } from "@/lib/ember/types";
import { formatDistance, formatHms, formatPace, metersFrom, parseClock } from "@/lib/ember/world";
import { cn } from "@/lib/cn";
import { AcroText, Card, Dial, DrawBars, PrimaryButton, readyColor, SectionLabel, Sheet, Skeleton } from "./bits";
import { IfDesk } from "./if-desk";

type Lens = StudyLens;
type Msg = { role: "user" | "coach"; text: string };
type Units = "lb" | "kg";

const LENSES: { id: Lens; label: string }[] = [
  { id: "if", label: "If" },
  { id: "lab", label: "Lab" },
  { id: "drill", label: "Drill" },
  { id: "notes", label: "Notes" },
  { id: "quiz", label: "Quiz" },
  { id: "coach", label: "Coach" },
];

const THREAD_KEY = "ember-coach-v1";

function readThread(): Msg[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(THREAD_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((row): row is Msg => {
        if (!row || typeof row !== "object") return false;
        const role = (row as { role?: unknown }).role;
        const text = (row as { text?: unknown }).text;
        return (role === "user" || role === "coach") && typeof text === "string";
      })
      .slice(-8);
  } catch {
    return [];
  }
}

function writeThread(rows: Msg[]) {
  try {
    sessionStorage.setItem(THREAD_KEY, JSON.stringify(rows.slice(-8)));
  } catch {
    /* private mode */
  }
}

export function Study() {
  const state = useEmber();
  const today = dayKey();
  const input: LabInput = useMemo(
    () => ({
      today,
      units: state.profile.units,
      activities: state.activities,
      workouts: state.workouts,
      exercises: state.exercises,
      meals: state.meals,
      checkins: state.checkins,
      body: state.body,
      targets: state.targets,
      gear: state.gear,
      habits: state.habits,
      habitLogs: state.habitLogs,
    }),
    [
      today,
      state.profile.units,
      state.activities,
      state.workouts,
      state.exercises,
      state.meals,
      state.checkins,
      state.body,
      state.targets,
      state.gear,
      state.habits,
      state.habitLogs,
    ],
  );
  const lab = useMemo(() => buildLab(input), [input]);
  const lens = state.studyLens ?? "lab";
  const call = argue(lab, latestSoreness(state.checkins, today), ALL_ON);
  const note = `${state.profile.name || "Athlete"}, goal ${state.profile.goal}, units ${state.profile.units}. ${state.profile.intention} Call with every model on: ${call.word}. ${call.votes.map((vote) => `${vote.name} ${vote.side === -1 ? "ease" : vote.side === 1 ? "push" : "quiet"}`).join(", ")}.`;
  const latestCheck = [...state.checkins].sort((a, b) => b.date.localeCompare(a.date))[0];
  const score = latestCheck ? readiness(latestCheck) : null;

  return (
    <div className="clay-section clay-study flex flex-col gap-6 px-4 pt-6 pb-8">
      <header className="clay-section-heading">
        <h1>Study</h1>
        <p className="mt-2 text-muted">
          Understand your rhythm. Explore your training, practice a formula, or ask the coach.
        </p>
      </header>

      <div className="ember-sticky">
        <div className="ember-fade">
          <div className="ember-noscroll glass glass-thick flex gap-1 overflow-x-auto rounded-full p-1 pe-6" role="tablist" aria-label="Study">
            {LENSES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={lens === item.id}
                onClick={() => state.setStudyLens(item.id)}
                className={cn(
                  "ember-chip press relative h-11 shrink-0 rounded-full px-4",
                  lens === item.id ? "bg-surface text-primary" : "text-muted",
                )}
              >
                {item.label}
                <span className={cn("absolute bottom-1 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full", lens === item.id ? "bg-primary" : "bg-transparent")} />
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="clay-study-note">Learning tools, not a diagnosis. The coach only responds when you ask.</p>
      {lens === "if" && <IfDesk input={input} lab={lab} />}
      {lens === "lab" && <LabView lab={lab} units={state.profile.units} score={score} />}
      {lens === "drill" && <Drill units={state.profile.units} />}
      {lens === "notes" && <Notes lab={lab} />}
      {lens === "quiz" && <Quiz lab={lab} />}
      {lens === "coach" && <Coach lab={lab} note={note} />}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="ember-card rounded-3xl p-5">
      <div className="text-xs text-faint">
        <AcroText text={label} />
      </div>
      <p className="mt-1 font-display text-3xl tabular-nums">{value}</p>
      <p className="mt-1 text-muted">{hint}</p>
    </div>
  );
}

function paceText(secPerKm: number, units: Units): string {
  if (!secPerKm || !Number.isFinite(secPerKm)) return "—";
  const sec = units === "lb" ? secPerKm * 1.609344 : secPerKm;
  return `${formatPace(sec)}/${units === "lb" ? "mi" : "km"}`;
}

function signedPct(n: number | null): string {
  if (n == null) return "—";
  return `${n > 0 ? "+" : ""}${Math.round(n * 100)}%`;
}

function LabView({ lab, units, score }: { lab: LabReport; units: Units; score: number | null }) {
  const [info, setInfo] = useState(false);
  const totalPattern = lab.patterns.push + lab.patterns.pull + lab.patterns.legs;
  return (
    <div className="flex flex-col gap-4">
      <div className="ember-hero" style={{ ["--tint" as string]: "var(--color-study)" }}>
      <Dial
        size={210}
        rings={[{ pct: score == null ? 0 : score / 100, color: readyColor(score) }]}
        value={score == null ? "—" : String(score)}
        caption="Readiness"
        label={score == null ? "No readiness score yet" : `Readiness ${score}`}
      />
      <DrawBars values={lab.daily} label="Seven daily loads, oldest on the left" color="var(--color-study)" />
      <p className="text-center text-sm text-muted">Seven days of load. Rest days stay in the picture.</p>
      </div>
      <p className="text-center font-medium">{acwrBand(lab.acwr)}</p>
      <button type="button" onClick={() => setInfo(true)} className="press mx-auto h-11 text-primary">
        How this is counted
      </button>
      <Sheet open={info} title="How this is counted" onClose={() => setInfo(false)}>
        <ul className="flex flex-col gap-3 text-muted">
          <li>Acute load divided by the chronic average. Inside about 0.8 to 1.3 is the band people talk about. It is a flag, not a law.</li>
          <li>Monotony is how similar the days were. Strain multiplies that by the week’s load.</li>
          <li>Ramp compares this 7 days with the 7 before. The 10% rule is a slogan.</li>
          <li>Edwards TRIMP is minutes times the heart-rate zone. Session RPE is minutes times feel, efforts only.</li>
          <li>VDOT is Daniels’ number from a hard run of at least 5 km. An easy source makes it too low.</li>
          <li>Riegel: T2 = T1 × (D2 / D1)^1.06. It assumes the source effort was a race.</li>
          <li>Critical speed uses two runs at least 10 minutes apart. A huge D′ means neither was maximal.</li>
        </ul>
      </Sheet>
      <SectionLabel>Load</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="ACWR"
          value={lab.acwr == null ? "—" : lab.acwr.toFixed(2)}
          hint={lab.acwr == null ? "Need a month of load." : "Load is in a readable band."}
        />
        <Stat
          label="Monotony"
          value={lab.monotony == null ? "—" : lab.monotony.toFixed(2)}
          hint={lab.strain == null ? "Rest days make this defined." : `Strain ${lab.strain}`}
        />
        <Stat
          label="CV"
          value={lab.cv == null ? "—" : trimNum(lab.cv)}
          hint="Spread of the last seven days."
        />
        <Stat
          label="Week z"
          value={lab.weekZ == null ? "—" : lab.weekZ.toFixed(2)}
          hint="This week against the previous five. Above 1 is a loud week."
        />
      </div>
      <p className="text-sm text-muted">{acwrBand(lab.acwr)}</p>

      <SectionLabel>Dose</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Ramp"
          value={signedPct(lab.ramp)}
          hint={lab.ramp == null ? "The previous week needs load before a percent means anything." : `This 7 days against the 7 before that (${lab.prevAcute}). The 10% rule is a slogan.`}
        />
        <Stat
          label="Run ACWR"
          value={lab.runAcwr == null ? "—" : lab.runAcwr.toFixed(2)}
          hint="Same ratio, running meters only. It can disagree with the load ACWR when the bike or the barbell moved."
        />
        <Stat
          label="Edwards"
          value={String(lab.edwards7)}
          hint={`7-day TRIMP. Minutes × the zone of the average heart rate. Month total ${lab.edwards28}. Not a file.`}
        />
        <Stat
          label="Session RPE"
          value={String(lab.srpe7)}
          hint="Efforts only. Minutes × (feel × 2), so a feel of 3 is RPE 6. Lifts are not in this pile."
        />
      </div>
      <p className="text-sm text-muted">
        {lab.restDays7} of the last 7 days carried no load. Frequency over 28 days is {trimNum(lab.sessionsPerWeek)} sessions a week.
        {lab.sportMin.length > 0 ? ` Minutes: ${lab.sportMin.map((s) => `${s.sport} ${s.min}`).join(" · ")}.` : ""}
      </p>

      <SectionLabel>Distribution</SectionLabel>
      <Card className="flex flex-col gap-2">
        <p className="text-sm">
          Easy {lab.easyMin} min · middle {lab.midMin} · hard {lab.hardMin}
          {lab.easyPct != null ? ` · ${Math.round(lab.easyPct * 100)}% easy` : ""}
        </p>
        <p className="text-sm text-muted">
          Easy is feel 1–2 and, when a heart rate exists, zone 2 or under. Hard is feel 4–5 or zone 4–5. This is not a heart-rate file. It is the average of each effort.
        </p>
        <p className="text-sm tabular-nums text-muted">Efforts per zone: {lab.zones.map((n, i) => `Z${i + 1} ${n}`).join(" · ")}</p>
      </Card>

      <SectionLabel>Endurance</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Long share"
          value={lab.longShare == null ? "—" : `${Math.round(lab.longShare * 100)}%`}
          hint={
            lab.longShare == null
              ? "Needs a week with some running."
              : `${formatDistance(lab.longestM, units, "run")} of ${formatDistance(lab.weekRunM, units, "run")}`
          }
        />
        <Stat
          label="Riegel half"
          value={lab.prediction ? formatHms(lab.prediction.halfSec) : "—"}
          hint={
            lab.prediction
              ? `From ${lab.prediction.name}${lab.prediction.easy ? ", which was easy" : ""}`
              : "Needs a run of at least 5 km."
          }
        />
      </div>
      {lab.prediction && (
        <p className="text-sm text-muted">
          Same formula puts a 10K at {formatHms(lab.prediction.tenSec)}. T2 = T1 × (D2 / D1)^1.06. It assumes the source effort was a race, not a jog.
        </p>
      )}

      <SectionLabel>Models</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="VDOT"
          value={lab.vdot == null ? "—" : lab.vdot.toFixed(1)}
          hint={
            lab.prediction
              ? `Daniels, from ${lab.prediction.name}${lab.prediction.easy ? ". Easy source, so this is low" : ""}.`
              : "Needs a run of at least 5 km."
          }
        />
        <Stat
          label="Critical speed"
          value={lab.critical ? `${trimNum(lab.critical.cs)} m/s` : "—"}
          hint={
            lab.critical
              ? `D′ ${Math.round(lab.critical.dPrime)} m. ${lab.critical.trusted ? "The pair looks usable." : "Not trusted. D′ left 40–350 m."}`
              : "Needs two runs at least 10 minutes apart."
          }
        />
      </div>
      {lab.paces && (
        <Card>
          <p className="text-sm text-muted">
            One velocity per fraction of that VDOT. Daniels prints a band. These are the midpoints the lab is willing to defend: 70, 80, 88, 98.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <li>Easy {paceText(lab.paces.easy, units)}</li>
            <li>Marathon {paceText(lab.paces.marathon, units)}</li>
            <li>Threshold {paceText(lab.paces.threshold, units)}</li>
            <li>Interval {paceText(lab.paces.interval, units)}</li>
          </ul>
        </Card>
      )}
      {lab.critical && (
        <p className="text-sm text-muted">
          CS = (D₂ − D₁) / (T₂ − T₁), using “{lab.critical.shortName}” and “{lab.critical.longName}”. D′ is the intercept, in meters. A huge D′ means neither effort was maximal, so the slope is an easy pace wearing a lab coat.
        </p>
      )}

      <SectionLabel>Pacing</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Fade"
          value={lab.fade == null ? "—" : signedPct(lab.fade)}
          hint={lab.fade == null ? "Needs runs with at least four splits." : `Mean of ${lab.fadeN} runs. Positive means the second half was slower.`}
        />
        <Stat
          label="Evenness"
          value={lab.evenness == null ? "—" : trimNum(lab.evenness.cv)}
          hint={lab.evenness ? `CV of kilometer pace on ${lab.evenness.name}.` : "Needs a run with four full kilometers."}
        />
        <Stat
          label="Climb"
          value={lab.elevPerKm == null ? "—" : `${trimNum(lab.elevPerKm)}`}
          hint="Meters of climb per kilometer, runs and hikes, last 28 days."
        />
        <Stat
          label="Shoes"
          value={lab.shoeM == null ? "—" : formatDistance(lab.shoeM, units, "run")}
          hint={lab.shoeName ? `${lab.shoeName}. Shops often say ~500 mi. Papers are a range, not a sensor.` : "No active shoes."}
        />
      </div>

      <SectionLabel>Strength</SectionLabel>
      <Stat
        label="Volume change"
        value={lab.volumeDelta == null ? "—" : `${lab.volumeDelta > 0 ? "+" : ""}${Math.round(lab.volumeDelta * 100)}%`}
        hint={
          lab.volumePrev === 0
            ? "Last week has no barbell volume to compare."
            : `${Math.round(lab.volumeNow).toLocaleString("en-US")} this week, ${Math.round(lab.volumePrev).toLocaleString("en-US")} last week.`
        }
      />
      <Card>
        <p className="text-sm text-muted">28-day barbell volume by pattern. Weight × reps. Bodyweight sets count as zero load, which is honest and harsh.</p>
        <div className="mt-3 flex flex-col gap-2">
          {(
            [
              ["Push", lab.patterns.push],
              ["Pull", lab.patterns.pull],
              ["Legs", lab.patterns.legs],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <div className="mb-1 flex justify-between text-sm">
                <span>{label}</span>
                <span className="tabular-nums text-muted">{Math.round(value).toLocaleString("en-US")}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-raised">
                <div
                  className="ember-bar h-full origin-left rounded-full bg-primary-mute"
                  style={{ transform: `scaleX(${totalPattern > 0 ? Math.max(0.02, value / totalPattern) : 0})` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
      {lab.lifts.length > 0 && (
        <ul className="grid grid-cols-2 gap-2">
          {lab.lifts.map((lift) => (
            <li key={lift.name} className="rounded-4xl border border-border bg-surface p-3">
              <p className="text-xs text-faint">{lift.name}</p>
              <p className="font-display text-2xl tabular-nums">{lift.e1rm}</p>
              <p className="text-xs text-muted">{lift.ratio == null ? "Epley, reps 1–10" : `${lift.ratio.toFixed(2)}× body mass`}</p>
            </li>
          ))}
        </ul>
      )}
      {lab.gap && (
        <Card>
          <p className="text-sm">
            {lab.gap.name}, {lab.gap.weight} × {lab.gap.reps}. Four formulas, one set, all refused past 10 reps.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-sm tabular-nums">
            <li>Epley {lab.gap.epley}</li>
            <li>Brzycki {lab.gap.brzycki}</li>
            <li>Lombardi {lab.gap.lombardi}</li>
            <li>O’Conner {lab.gap.oconner}</li>
          </ul>
          <p className="mt-2 text-sm text-muted">The spread is the lesson. None of them is the single you did not lift.</p>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Sets, 7 days"
          value={String(lab.sets.push + lab.sets.pull + lab.sets.legs + lab.sets.core)}
          hint={`Push ${lab.sets.push} · pull ${lab.sets.pull} · legs ${lab.sets.legs}. ${lab.sets.hard} of them were 8 reps or fewer.`}
        />
        <Stat
          label="Bar / e1RM"
          value={lab.meanIntensity == null ? "—" : `${Math.round(lab.meanIntensity * 100)}%`}
          hint="Mean of this week’s loaded sets divided by that lift’s Epley estimate. Needs three such sets."
        />
      </div>
      <Card>
        <p className="text-sm text-muted">Relative strength is the Epley estimate divided by the latest scale weight. A ratio, not a grade.</p>
        <p className="mt-2 text-sm tabular-nums">
          Squat {lab.relative.squat == null ? "—" : `${lab.relative.squat.toFixed(2)}×`} · Bench{" "}
          {lab.relative.bench == null ? "—" : `${lab.relative.bench.toFixed(2)}×`} · Deadlift{" "}
          {lab.relative.deadlift == null ? "—" : `${lab.relative.deadlift.toFixed(2)}×`}
        </p>
      </Card>

      <SectionLabel>Recovery</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Protein days" value={`${lab.proteinDays}/7`} hint={lab.proteinPerKg == null ? "Log a body weight for g/kg." : `${lab.proteinPerKg.toFixed(2)} g/kg target`} />
        <Stat
          label="Sleep"
          value={lab.sleepAvg == null ? "—" : `${trimNum(lab.sleepAvg)}h`}
          hint={
            lab.sleepDebt == null
              ? "Check in for a week."
              : lab.sleepDebt > 0
                ? `${trimNum(lab.sleepDebt)}h short of 8h`
                : `${trimNum(-lab.sleepDebt)}h over 8h`
          }
        />
        <Stat
          label="Sleep × load"
          value={lab.sleepLoadR == null ? "—" : lab.sleepLoadR.toFixed(2)}
          hint={`Pearson r, n=${lab.sleepLoadN}. Next-day load, not causation.`}
        />
        <Stat
          label="Readiness"
          value={lab.readinessAvg == null ? "—" : String(Math.round(lab.readinessAvg))}
          hint="Mean of the week’s check-ins. Sleep is 35% of that score."
        />
        <Stat
          label="Sleep SD"
          value={lab.sleepSd == null ? "—" : trimNum(lab.sleepSd)}
          hint="Sample SD of hours. A steady 7 beats a 9 and a 5 that average the same."
        />
        <Stat
          label="Scale"
          value={lab.weightSlope == null ? "—" : `${lab.weightSlope > 0 ? "+" : ""}${trimNum(lab.weightSlope)}`}
          hint={`Least-squares slope, ${units === "kg" ? "kg" : "lb"} per week, last weigh-ins. Not a metabolism.`}
        />
        <Stat
          label="Calories"
          value={lab.kcalDays === 0 ? "—" : `${lab.kcalHit}/${lab.kcalDays}`}
          hint={lab.kcalAvg == null ? "Log a meal." : `${Math.round(lab.kcalAvg)} mean kcal, counted when within 10% of the target.`}
        />
        <Stat
          label="Meals"
          value={lab.mealsN === 0 ? "—" : `${lab.mealsHit}/${lab.mealsN}`}
          hint={`Meals at or above ${Math.round(lab.mealGrams)} g protein. 0.3 g/kg when a weight exists, else 25 g.`}
        />
      </div>
      <p className="text-sm text-muted">
        {lab.trained28} days in the last 28 had a logged effort or a finished lift.
        {lab.habitRate == null ? "" : ` Habit slots hit ${Math.round(lab.habitRate * 100)}% of the week’s possible checks.`}
      </p>
    </div>
  );
}

const NOTES: { title: string; body: string; yours: (lab: LabReport) => string }[] = [
  {
    title: "Acute to chronic",
    body: "ACWR is last week’s load divided by the average week of the last four. Gabbett’s group argued that 0.8–1.3 was a “sweet spot” and that jumps past 1.5 raised soft-tissue risk. Later work showed the ratio is mathematically coupled (the acute week sits inside the chronic window) and that the cutoff does not travel cleanly between sports. Use it as a spike detector. Do not treat 1.30 as a cliff.",
    yours: (lab) => acwrBand(lab.acwr),
  },
  {
    title: "Monotony and strain",
    body: "Foster’s monotony is the mean daily load divided by the standard deviation of those days, usually seven of them, zeros included. Strain is the week’s total times that monotony. A week of identical hard days scores high even if the total is moderate. A week with a long day and two real rests scores lower. Sample SD (divide by n−1) is what a stats class expects. CV is SD ÷ mean, so CV = 1 / monotony when both exist.",
    yours: (lab) =>
      lab.monotony == null
        ? "Your last seven days don’t have enough spread to divide. A flat week, including a flat easy week, makes the ratio blow up or vanish."
        : `Your monotony is ${lab.monotony.toFixed(2)}, strain ${lab.strain}. CV is ${lab.cv == null ? "undefined" : lab.cv.toFixed(2)}.`,
  },
  {
    title: "Two models, one week",
    body: "The Plan tab’s fitness, fatigue, and form are a Banister sketch: fitness is six weeks of load averaged into one week, fatigue is just the last seven days, form is the difference. ACWR is a ratio of an acute week to a chronic week. They can disagree. A taper drops fatigue faster than fitness, so form goes positive while ACWR falls under 1. Neither model knows your joints.",
    yours: (lab) => `On your log, fitness ${lab.fitness}, fatigue ${lab.fatigue}, form ${lab.form}. ACWR is ${lab.acwr == null ? "not ready" : lab.acwr.toFixed(2)}.`,
  },
  {
    title: "Polarized minutes",
    body: "Seiler’s observation, mostly in endurance athletes, was that elite weeks put about 80% of sessions very easy and about 20% genuinely hard, with little in the middle. The lab here sorts by how the effort felt, and by the zone of the average heart rate when one was logged. That is coarser than a recording. An easy long run with one hard hill can still land in “easy” if the average stayed down.",
    yours: (lab) =>
      lab.easyPct == null
        ? "Not enough moving time in the last month to talk about a split."
        : `${Math.round(lab.easyPct * 100)}% of recent moving minutes sat in the easy bucket. The textbook picture is near 80, not 100. All easy is under-training the top end. All hard is a different mistake.`,
  },
  {
    title: "Riegel’s exponent",
    body: "Pete Riegel’s rule of thumb: time at a new distance equals time at the old one times the distance ratio to the power 1.06. The extra 0.06 is the cost of lasting longer. It was fit on race results, roughly from a mile to a marathon. It gets worse when the source run was easy, hilly, hot, or much shorter than the target. A 5 km jog does not predict a half marathon you could race tomorrow.",
    yours: (lab) =>
      lab.prediction
        ? `${lab.prediction.name} projects to ${formatHms(lab.prediction.halfSec)} for a half${lab.prediction.easy ? ". Feel was easy, so treat that clock as a floor you have not earned" : ""}.`
        : "Log a run of at least 5 km and the projection appears.",
  },
  {
    title: "Epley’s estimate",
    body: "e1RM = weight × (1 + reps / 30). It is an estimate of a single you did not lift. The app refuses the formula past 10 reps because the line was not built for high-rep sets and the error gets large. A bodyweight pull-up stores a load of zero, so it will not produce a 1RM. Compare estimates only inside the same lift and the same rep range.",
    yours: (lab) =>
      lab.lifts.length === 0
        ? "No loaded set in the 1–10 rep window has a best yet."
        : `Highest estimates right now: ${lab.lifts.map((l) => `${l.name} ${l.e1rm}`).join(", ")}.`,
  },
  {
    title: "Overload, counted",
    body: "Progressive overload means the stress has to rise over time, then back off. Volume (weight × reps) is one stress. It ignores bar speed, how close you were to failing, and sleep. A +10% week is a nudge. A +40% week is a spike even if ACWR still looks calm, because this comparison is only the barbell and only two weeks.",
    yours: (lab) =>
      lab.volumeDelta == null
        ? "There isn’t a previous week of lifting to subtract from."
        : `Barbell volume moved ${lab.volumeDelta > 0 ? "up" : "down"} ${Math.abs(Math.round(lab.volumeDelta * 100))}% from last week.`,
  },
  {
    title: "Protein per kilogram",
    body: "Resistance-training reviews cluster around 1.6–2.2 g of protein per kg of body mass per day when the goal is to keep or add muscle. The lab divides your daily protein target by the latest scale weight. Hitting the target on the calendar is a separate question: a perfect target you miss six days a week is a note in a book.",
    yours: (lab) =>
      lab.proteinPerKg == null
        ? "Log a body weight and the grams-per-kilo appears."
        : `Your target is ${lab.proteinPerKg.toFixed(2)} g/kg. You hit it on ${lab.proteinDays} of the last 7 days.`,
  },
  {
    title: "A correlation is a start",
    body: "Pearson r measures linear association from −1 to 1. Here it pairs each check-in’s sleep with the training load of the next day. It needs at least five pairs, and both columns have to vary. A negative r would mean longer sleep lined up with lighter next days — which might be you resting on purpose, not sleep causing rest. n is small. Do not quote a p-value you did not compute.",
    yours: (lab) =>
      lab.sleepLoadR == null
        ? `Not enough varied pairs yet (n=${lab.sleepLoadN}, need 5, and both sleep and load have to move).`
        : `r = ${lab.sleepLoadR.toFixed(2)} on ${lab.sleepLoadN} pairs. Say the direction in a sentence before you believe it.`,
  },
  {
    title: "How readiness is built",
    body: "The number on Today is not a wearable. It is a weighted sum: sleep relative to 8 hours is 35%, energy 25%, mood 15%, and the inverse of soreness 25%, scaled to 100. Change the weights and the number changes. That is the point of writing the formula down. If you only check in on good days, the average is biased high. Stats people call that selection.",
    yours: (lab) =>
      lab.readinessAvg == null ? "No check-ins in the last week." : `This week’s check-ins average ${Math.round(lab.readinessAvg)}.`,
  },
  {
    title: "The ten percent rule",
    body: "A coaching slogan says not to raise weekly mileage more than about 10%. The studies behind it are thin, and a percent of a tiny base is a different stress than a percent of a big one. Ramp here is (this 7 days − the previous 7) / the previous 7, using the app’s load, not miles. A run-only ACWR sits beside it so a bike week cannot hide a running spike, and a running week cannot hide a lifting one.",
    yours: (lab) =>
      lab.ramp == null
        ? "The week before this one is too empty for a percent."
        : `Load moved ${lab.ramp > 0 ? "up" : "down"} ${Math.abs(Math.round(lab.ramp * 100))}%. Run-distance ACWR is ${lab.runAcwr == null ? "not ready" : lab.runAcwr.toFixed(2)}.`,
  },
  {
    title: "Three ways to count a week",
    body: "The app’s load is minutes × a sport weight × (0.55 + feel/5), plus a separate number for a finished lift. Edwards TRIMP multiplies minutes by the zone of the average heart rate (weights 1 through 5). Foster’s session RPE is minutes × RPE. This lab maps feel 1–5 onto 2, 4, 6, 8, 10 and leaves the barbell out, because the lift has no session RPE. Same week, three piles. If they disagree, believe the disagreement.",
    yours: (lab) => `Your 7-day Edwards number is ${lab.edwards7}. Session RPE on efforts is ${lab.srpe7}. The app’s acute load, which includes lifts, is ${lab.acute}.`,
  },
  {
    title: "Daniels’ VDOT",
    body: "Jack Daniels estimates a pseudo-VO2max from a race. Velocity in meters per minute goes into VO2 = −4.60 + 0.182258v + 0.000104v². The fraction of VO2max you can hold shrinks as the race gets longer: 0.8 + 0.1894393e^(−0.012778t) + 0.2989558e^(−0.1932605t), with t in minutes. VDOT is VO2 divided by that fraction. It assumes the effort was as hard as you could sustain. An easy run produces a VDOT you have not earned. The paces here are single fractions (70, 80, 88, 98), not the ranges in the book.",
    yours: (lab) =>
      lab.vdot == null
        ? "No run of 5 km or more."
        : `VDOT ${lab.vdot.toFixed(1)} from ${lab.prediction?.name ?? "that run"}${lab.prediction?.easy ? ", and feel says it was easy" : ""}.`,
  },
  {
    title: "Critical speed",
    body: "Plot distance against time for two maximal efforts. Critical speed is the slope, meters per second. D′ (D prime) is the intercept, the meters you can spend above that speed. Two points are the smallest model that has both parameters, and they are brittle: the efforts need to be hard and far enough apart in duration (this lab asks for 10 minutes). If D′ lands outside about 40–350 m, the line fitted an easy pace, not a physiological ceiling. Say the fit failed. Do not invent a race plan from it.",
    yours: (lab) =>
      lab.critical
        ? `${lab.critical.cs.toFixed(2)} m/s, D′ ${Math.round(lab.critical.dPrime)} m, from ${lab.critical.shortName} and ${lab.critical.longName}. ${lab.critical.trusted ? "Inside the range." : "Outside the range, so the model is a demonstration, not a pace."}`
        : "Two runs separated by at least 10 minutes are still missing.",
  },
  {
    title: "A positive split",
    body: "Fade is (second-half pace − first-half pace) / first-half pace, using the kilometer splits already on the effort. Positive means you slowed. Evenness is the coefficient of variation of those kilometer paces on the run with the most of them. A small CV is a flat effort. It is not automatically better: a workout with strides should be uneven. Read the name of the run before you praise the number.",
    yours: (lab) =>
      lab.fade == null
        ? "No run with four splits yet."
        : `Mean fade ${Math.round(lab.fade * 100)}% across ${lab.fadeN} runs.${lab.evenness ? ` Pace CV ${lab.evenness.cv.toFixed(2)} on ${lab.evenness.name}.` : ""}`,
  },
  {
    title: "Formulas that disagree",
    body: "Epley: weight × (1 + reps/30). Brzycki: weight × 36 / (37 − reps). Lombardi: weight × reps^0.10. O’Conner: weight × (1 + reps/40). On a set of 5 they already disagree, and the gap widens as reps rise. The lab caps all four at 10 reps for the same reason Epley was capped: the lines were not built for sets of 20. Quote the formula with the number. “My max” without a formula is a vibe.",
    yours: (lab) =>
      lab.gap
        ? `${lab.gap.name} ${lab.gap.weight}×${lab.gap.reps} spans ${Math.min(lab.gap.epley, lab.gap.brzycki, lab.gap.lombardi, lab.gap.oconner)} to ${Math.max(lab.gap.epley, lab.gap.brzycki, lab.gap.lombardi, lab.gap.oconner)}.`
        : "Log a loaded set of 1–10 reps.",
  },
  {
    title: "Sets, not just tonnage",
    body: "Hypertrophy papers usually dose the week in hard sets per muscle, not in weight × reps. Schoenfeld’s reviews put useful weekly volume in a wide band, often cited from about 10 sets upward, with diminishing returns and a lot of individual noise. This lab counts sets by movement pattern, which is coarser than a muscle, and it calls a set “heavier” only when the reps were 8 or fewer. That is a proxy for intensity. It is not RIR, because RIR was never logged.",
    yours: (lab) =>
      `This week: push ${lab.sets.push}, pull ${lab.sets.pull}, legs ${lab.sets.legs}, core ${lab.sets.core}. Heavier proxy: ${lab.sets.hard}. Mean load is ${lab.meanIntensity == null ? "not ready" : Math.round(lab.meanIntensity * 100) + "% of Epley"}.`,
  },
  {
    title: "Protein across the day",
    body: "A daily total around 1.6–2.2 g/kg is the usual resistance-training range. Distribution is a second question. Areta and others found muscle protein synthesis responded better to protein spread through the day than to one dump, and per-meal doses around 0.4 g/kg are often where the curve flattens for a young lifter. The lab flags meals at 0.3 g/kg (or 25 g if there is no body weight) so a day of one giant dinner does not look like even feeding.",
    yours: (lab) => `${lab.mealsHit} of ${lab.mealsN} meals this week cleared ${Math.round(lab.mealGrams)} g. The daily target was hit on ${lab.proteinDays} of 7 days.`,
  },
  {
    title: "Mean sleep is not regular sleep",
    body: "Two people can average 7 hours. One sleeps 7 every night. The other alternates 5 and 9. The standard deviation tells them apart. Irregular sleep is its own stress in the sleep literature, separate from the average. This is the sample SD of the hours you typed, not a wearable’s midpoint of the night. Selection still applies: missing bad nights makes the SD look calmer than the week was.",
    yours: (lab) =>
      lab.sleepSd == null
        ? "Need at least three check-ins in the week."
        : `Mean ${lab.sleepAvg == null ? "—" : trimNum(lab.sleepAvg)} h, SD ${trimNum(lab.sleepSd)} h.`,
  },
  {
    title: "A line through the scale",
    body: "The weekly slope is ordinary least squares: weight against the day number, times 7. It needs three weigh-ins. It is descriptive. It does not know if you ate, if the last number was post-workout, or if you changed the time of day. A slope and a story are different assignments. Quote n when you quote the slope.",
    yours: (lab) =>
      lab.weightSlope == null ? "Not enough weigh-ins." : `About ${lab.weightSlope > 0 ? "+" : ""}${trimNum(lab.weightSlope)} per week on the recent points.`,
  },
];

function Notes({ lab }: { lab: LabReport }) {
  const [open, setOpen] = useState(NOTES[0]?.title ?? "");
  return (
    <ul className="flex flex-col gap-2">
      {NOTES.map((note) => {
        const on = open === note.title;
        return (
          <li key={note.title} className="rounded-4xl border border-border bg-surface">
            <button type="button" onClick={() => setOpen(on ? "" : note.title)} className="flex w-full items-center justify-between px-4 py-3 text-left">
              <span className="font-display text-2xl">{note.title}</span>
              <span className="text-xs text-faint">{on ? "Close" : "Open"}</span>
            </button>
            {on && (
              <div className="flex flex-col gap-3 px-4 pb-4">
                <p className="text-sm text-muted">{note.body}</p>
                <p className="text-sm">{note.yours(lab)}</p>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const STATIC_QUIZ: { q: string; choices: string[]; answer: number; why: string }[] = [
  {
    q: "Foster’s monotony divides the mean daily load by what?",
    choices: ["The week’s largest day", "The standard deviation of the daily loads", "The chronic load", "The number of sessions"],
    answer: 1,
    why: "Mean ÷ SD. Identical days make the SD tiny and monotony huge.",
  },
  {
    q: "Epley, 100 for 5 reps. The estimate is closest to:",
    choices: ["105", "117", "150", "130"],
    answer: 1,
    why: "100 × (1 + 5/30) = 100 × 1.166… ≈ 117.",
  },
  {
    q: "In the readiness score on Today, which input has the largest weight?",
    choices: ["Mood", "Soreness", "Sleep", "Energy"],
    answer: 2,
    why: "Sleep is 0.35. Energy is 0.25, freshness from soreness is 0.25, mood is 0.15.",
  },
  {
    q: "Riegel’s exponent on the distance ratio is:",
    choices: ["1.00, pure proportion", "1.06", "2.00", "0.80"],
    answer: 1,
    why: "The 0.06 is the endurance tax. 1.00 would say a half is just 2.1 times a 10K, which is too fast.",
  },
  {
    q: "A Pearson r of −0.4 with n = 6 means:",
    choices: [
      "Sleep caused the next day to be easier",
      "A modest negative association, too small a sample to preach",
      "The loads were random, so r must be near zero",
      "The formula failed",
    ],
    answer: 1,
    why: "r is association. Six pairs is a sketch. Sign and size, then stop.",
  },
  {
    q: "Critical speed, in the two-point model, is:",
    choices: ["The average heart rate", "The slope of distance over time", "D′, the intercept", "Your easy pace plus 10%"],
    answer: 1,
    why: "CS = (D₂ − D₁) / (T₂ − T₁). D′ is the leftover meters, not the slope.",
  },
  {
    q: "Epley and Brzycki disagree on the same set of 5. The careful sentence is:",
    choices: [
      "The higher one is the true max",
      "The estimate depends on the formula",
      "Both are exact because the math is algebra",
      "Ignore both and use the last warm-up",
    ],
    answer: 1,
    why: "100 × (1 + 5/30) ≈ 117. 100 × 36/32 = 112.5. Same bar, two models.",
  },
  {
    q: "A positive split on this lab means:",
    choices: ["The first half was slower", "The second half was slower", "Heart rate fell", "The run was a negative calorie day"],
    answer: 1,
    why: "Fade = (second-half pace − first-half pace) / first-half pace. Positive is slowing down.",
  },
  {
    q: "Daniels’ VDOT taken from an easy long run:",
    choices: [
      "Is exactly your VO2max",
      "Underestimates a race-based VDOT, because the formula assumes a maximal effort",
      "Does not use pace at all",
      "Gets more accurate as the run gets easier",
    ],
    answer: 1,
    why: "The fraction-of-VO2max term is built for a race you could just hold. Jogging through it makes the quotient too small.",
  },
  {
    q: "Weekly hypertrophy dose in the reviews is usually counted as:",
    choices: ["Body weight × miles", "Hard sets per muscle", "Only the heaviest single", "Calories eaten after training"],
    answer: 1,
    why: "Sets, not tonnage. This app’s patterns are coarser than muscles, and “8 reps or fewer” is a stand-in for a hard set.",
  },
];

function Quiz({ lab }: { lab: LabReport }) {
  const dynamic = {
    q:
      lab.acwr == null
        ? "When chronic load is still near zero, ACWR is:"
        : `Your ACWR is ${lab.acwr.toFixed(2)}. Against the popularized 0.8–1.3 band, it sits:`,
    choices:
      lab.acwr == null
        ? ["Exactly 1", "Undefined until the month exists", "Always safe", "Equal to monotony"]
        : ["Below 0.8", "Inside 0.8–1.3", "Above 1.3 and at or under 1.5", "Above 1.5"],
    answer: lab.acwr == null ? 1 : lab.acwr < 0.8 ? 0 : lab.acwr <= 1.3 ? 1 : lab.acwr <= 1.5 ? 2 : 3,
    why:
      lab.acwr == null
        ? "Dividing by a tiny chronic load is how a quiet month becomes a fake spike."
        : "The band is a citation, not a medical line. Know which side of it you are on, and know the citation is argued.",
  };
  const items = [dynamic, ...STATIC_QUIZ];
  const [picks, setPicks] = useState<(number | null)[]>(() => items.map(() => null));
  const [show, setShow] = useState(false);
  const [shake, setShake] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const score = picks.reduce<number>((sum, pick, i) => (pick === items[i]?.answer ? sum + 1 : sum), 0);

  useEffect(() => {
    if (!shake || !box.current) return;
    box.current.querySelectorAll("[data-miss]").forEach((node) => {
      const el = node as HTMLElement;
      el.classList.remove("ember-shake");
      void el.offsetWidth;
      el.classList.add("ember-shake");
    });
  }, [shake]);

  return (
    <div ref={box} className="flex flex-col gap-3">
      <p className="text-sm text-muted">Eleven questions. One uses your ACWR, so the right choice moves when the log moves.</p>
      {items.map((item, qi) => {
        const miss = picks[qi] == null && shake > 0;
        return (
          <Card key={item.q} data-miss={miss || undefined} className={cn("flex flex-col gap-2", miss && "border-danger")}>
            <p className="text-sm">{item.q}</p>
          {item.choices.map((choice, ci) => {
            const picked = picks[qi] === ci;
            const correct = show && ci === item.answer;
            const wrong = show && picked && ci !== item.answer;
            return (
              <button
                key={choice}
                type="button"
                disabled={show}
                onClick={() =>
                  setPicks((prev) => {
                    const next = [...prev];
                    next[qi] = ci;
                    return next;
                  })
                }
                className={cn(
                  "h-11 rounded-2xl border px-3 text-left text-sm",
                  correct && "border-primary bg-primary-soft text-fg",
                  wrong && "border-border text-faint",
                  !show && picked && "border-primary text-fg",
                  !picked && !correct && "border-border text-muted",
                )}
              >
                {choice}
              </button>
            );
          })}
          {show && <p className="text-sm text-muted">{item.why}</p>}
          </Card>
        );
      })}
      {!show ? (
        <PrimaryButton
          onClick={() => {
            if (picks.some((p) => p == null)) {
              setShake((n) => n + 1);
              toast("Answer every question first.");
              return;
            }
            setShow(true);
          }}
        >
          Check
        </PrimaryButton>
      ) : (
        <p className="font-display text-3xl">
          {score} / {items.length}
        </p>
      )}
    </div>
  );
}

const CARDS: { front: string; back: string }[] = [
  { front: "ACWR", back: "Acute 7-day load ÷ the average week of the last 28 days. A spike detector. The acute week sits inside the chronic window, so the ratio is coupled." },
  { front: "Foster monotony", back: "Mean of the 7 daily loads, zeros included, divided by their sample standard deviation. Flat weeks blow it up." },
  { front: "Foster strain", back: "Week’s total load × monotony. High when the days look the same, even if the total is only moderate." },
  { front: "CV and monotony", back: "CV = SD ÷ mean. When both exist, CV = 1 / monotony. Same spread, two dialects." },
  { front: "Riegel", back: "T2 = T1 × (D2 / D1)^1.06. The 0.06 is the endurance tax. Built on races, roughly a mile to a marathon." },
  { front: "Epley", back: "e1RM = weight × (1 + reps / 30). This app stops at 10 reps. A bodyweight set has no load, so no estimate." },
  { front: "Brzycki", back: "weight × 36 / (37 − reps). On a set of 5 it sits a little under Epley. The gap is the point." },
  { front: "VDOT, the idea", back: "VO2 from pace, divided by the fraction of VO2max a maximal effort of that duration can hold. An easy run makes it too small." },
  { front: "Critical speed", back: "Slope of the line through two efforts: (D2 − D1) / (T2 − T1). D′ is the intercept in meters. A wild D′ means the efforts were not maximal." },
  { front: "Edwards TRIMP", back: "Minutes × zone. Here the zone is the zone of the average heart rate, weights 1–5, not minute-by-minute time in zone." },
  { front: "Session RPE", back: "Foster: minutes × RPE. This lab maps feel 1–5 onto 2, 4, 6, 8, 10 and does not invent an RPE for the barbell." },
  { front: "Positive split", back: "Second half slower than the first. Fade = (pace2 − pace1) / pace1. Negative fade is a negative split." },
  { front: "Seiler’s split", back: "About 80% of endurance sessions very easy, about 20% genuinely hard, little in the middle. Averages hide hills." },
  { front: "Weekly sets", back: "Hypertrophy dose is usually hard sets per muscle, not tonnage. Patterns here are coarser than muscles. Reps ≤ 8 is a proxy, not RIR." },
  { front: "Protein, two questions", back: "Daily: about 1.6–2.2 g/kg. Per meal: spreading it matters, and the curve often flattens near 0.4 g/kg." },
  { front: "Readiness weights", back: "Sleep/8 is 0.35, energy 0.25, mood 0.15, inverse of soreness 0.25, scaled to 100. Change a weight and the number changes." },
];

function Drill({ units }: { units: Units }) {
  const [index, setIndex] = useState(0);
  const [face, setFace] = useState<"front" | "back">("front");
  const [known, setKnown] = useState(0);
  const [missed, setMissed] = useState(0);
  const card = CARDS[index] ?? CARDS[0]!;

  function grade(hit: boolean) {
    if (hit) setKnown((n) => n + 1);
    else setMissed((n) => n + 1);
    setFace("front");
    setIndex((n) => (n + 1) % CARDS.length);
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionLabel>Cards</SectionLabel>
      <button
        type="button"
        onClick={() => setFace((f) => (f === "front" ? "back" : "front"))}
        className="flex min-h-44 flex-col justify-between rounded-4xl border border-border bg-surface p-4 text-left"
      >
        <span className="text-xs tracking-widest text-faint uppercase">{face === "front" ? "Term" : "Answer"} · {index + 1}/{CARDS.length}</span>
        <span className={cn("mt-3", face === "front" ? "font-display text-3xl" : "text-sm text-muted")}>{face === "front" ? card.front : card.back}</span>
        <span className="mt-4 text-xs text-faint">Tap to turn. Knew {known} · missed {missed}</span>
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => grade(false)} className="h-12 rounded-full bg-raised text-sm">
          Missed
        </button>
        <button type="button" onClick={() => grade(true)} className="h-12 rounded-full bg-primary text-sm font-medium text-primary-fg">
          Knew it
        </button>
      </div>

      <FormulaBench />
      <RaceBench units={units} />
    </div>
  );
}

function FormulaBench() {
  const [weight, setWeight] = useState("100");
  const [reps, setReps] = useState("5");
  const w = Number(weight);
  const r = Number(reps);
  const ready = Number.isFinite(w) && w > 0 && Number.isFinite(r) && r >= 1 && r <= 10;
  const rows = ready
    ? [
        ["Epley", epley(w, r)],
        ["Brzycki", brzycki(w, r)],
        ["Lombardi", lombardi(w, r)],
        ["O’Conner", oconner(w, r)],
      ]
    : [];

  return (
    <Card className="flex flex-col gap-3">
      <SectionLabel>Same set, four lines</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Weight" value={weight} onChange={setWeight} />
        <Field label="Reps" value={reps} onChange={setReps} />
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Use a load above zero and 1–10 reps. Past 10, the lines were not built for the set.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 text-sm tabular-nums">
          {rows.map(([name, value]) => (
            <li key={String(name)}>
              {name} {value == null ? "—" : value}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RaceBench({ units }: { units: Units }) {
  const [dist, setDist] = useState(units === "lb" ? "6.2" : "10");
  const [clock, setClock] = useState("52:00");
  const amount = Number(dist);
  const sec = parseClock(clock);
  const meters = Number.isFinite(amount) && amount > 0 ? metersFrom(amount, units, "run") : 0;
  const vdot = sec && meters >= 1500 ? vdotOf(meters, sec) : null;
  const unit = units === "lb" ? "mi" : "km";

  return (
    <Card className="flex flex-col gap-3">
      <SectionLabel>One effort, two models</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`Distance (${unit})`} value={dist} onChange={setDist} />
        <Field label="Time" value={clock} onChange={setClock} mode="text" />
      </div>
      {vdot == null || !sec ? (
        <p className="text-sm text-muted">A distance and a clock, like 52:00. VDOT starts at 1.5 km. It still assumes you raced it.</p>
      ) : (
        <>
          <p className="font-display text-3xl tabular-nums">{vdot.toFixed(1)}</p>
          <p className="text-xs text-faint">
            <span className="ember-acro">VDOT</span> if that effort was maximal
          </p>
          <ul className="grid grid-cols-2 gap-2 text-sm">
            <li>Easy {paceText(paceSeconds(vdot, 0.7) ?? 0, units)}</li>
            <li>Threshold {paceText(paceSeconds(vdot, 0.88) ?? 0, units)}</li>
            <li>Riegel 10K {formatHms(riegelTime(sec, meters, 10000))}</li>
            <li>Riegel half {formatHms(riegelTime(sec, meters, 21097))}</li>
          </ul>
        </>
      )}
    </Card>
  );
}

function Field({
  label,
  value,
  onChange,
  mode = "decimal",
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  mode?: "decimal" | "text";
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs tracking-wide text-faint uppercase">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 12))}
        inputMode={mode}
        className="h-12 w-full rounded-2xl border border-border bg-raised px-3 text-base text-fg outline-none"
      />
    </label>
  );
}

const PROMPTS = [
  "Which number on this log is the most misleading, and why?",
  "Compare my 1RM formulas. What should I actually believe?",
  "Is my critical speed a real model or a failed fit?",
];

function Coach({ lab, note }: { lab: LabReport; note: string }) {
  const briefing = useMemo(() => briefingOf(lab, note), [lab, note]);
  const [thread, setThread] = useState<Msg[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastAt, setLastAt] = useState(0);
  const [askBad, setAskBad] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  const [lastQ, setLastQ] = useState("");
  const [askShake, setAskShake] = useState(0);
  const askRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = askRef.current;
    if (!el || !askShake) return;
    el.classList.remove("ember-shake");
    void el.offsetWidth;
    el.classList.add("ember-shake");
  }, [askShake]);

  useEffect(() => {
    setThread(readThread());
  }, []);

  async function send(text: string) {
    const q = text.trim();
    if (busy) return;
    if (!q) {
      setAskBad(true);
      setAskShake((n) => n + 1);
      toast("Ask something first.");
      return;
    }
    if (Date.now() - lastAt < 12000) {
      toast("Give it a few seconds.");
      return;
    }
    setBusy(true);
    setFail(null);
    setLastQ(q);
    setLastAt(Date.now());
    const withUser = [...thread, { role: "user" as const, text: q }].slice(-8);
    setThread(withUser);
    writeThread(withUser);
    setQuestion("");
    try {
      const reply = await askCoach({ data: { question: q, briefing } });
      if (!reply.ok) {
        setFail(reply.error);
        return;
      }
      const next = [...withUser, { role: "coach" as const, text: reply.text }].slice(-8);
      setThread(next);
      writeThread(next);
    } catch {
      setFail("The coach couldn’t be reached.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        The coach reads this briefing, including VDOT, critical speed, and the 1RM spread. You start it. The drill beside it does not call anyone.
      </p>
      <details className="rounded-4xl border border-border bg-surface p-4">
        <summary className="cursor-pointer text-sm">What the coach can see</summary>
        <p className="mt-3 text-sm whitespace-pre-wrap text-muted">{briefing}</p>
      </details>
      <div className="flex flex-col gap-2">
        {PROMPTS.map((prompt) => (
          <button key={prompt} type="button" onClick={() => void send(prompt)} className="press h-11 rounded-full bg-raised px-4 text-left text-sm text-muted">
            {prompt}
          </button>
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {thread.map((msg, i) => (
          <li key={`${msg.role}-${i}`} className={cn("rounded-4xl border px-4 py-3 text-sm", msg.role === "user" ? "border-border bg-raised" : "border-primary bg-primary-soft")}>
            <p className="text-xs tracking-widest text-faint uppercase">{msg.role === "user" ? "You" : "Coach"}</p>
            <p className="mt-1 whitespace-pre-wrap">{msg.text}</p>
          </li>
        ))}
      </ul>
      {busy && (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="The coach is writing">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      )}
      {fail && (
        <p role="alert">{fail}</p>
      )}
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(question);
        }}
      >
        <label className="block">
          <span className="ember-label mb-1.5 block text-xs tracking-wide text-faint uppercase">Question</span>
          <textarea
            ref={askRef}
            value={question}
            aria-invalid={askBad || undefined}
            onChange={(e) => {
              const next = e.target.value.slice(0, 400);
              setQuestion(next);
              if (next.trim()) setAskBad(false);
            }}
            rows={3}
            placeholder="Why is my monotony high if the miles feel easy?"
            className={cn(
              "w-full rounded-2xl border bg-raised px-3 py-3 text-base text-fg outline-none placeholder:text-muted",
              askBad ? "border-danger" : "border-border",
            )}
          />
        </label>
        {fail ? (
          <PrimaryButton type="button" onClick={() => void send(lastQ)}>
            Try again
          </PrimaryButton>
        ) : (
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? "Thinking" : "Ask"}
          </PrimaryButton>
        )}
      </form>
    </div>
  );
}
