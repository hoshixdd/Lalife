import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ALL_ON,
  SCENES,
  TRIAL_PRESETS,
  argue,
  coals,
  latestSoreness,
  readTrial,
  sceneInput,
  sceneLine,
  type ModelId,
} from "@/lib/ember/argue";
import { buildLab, type LabInput, type LabReport } from "@/lib/ember/lab";
import { useEmber } from "@/lib/ember/store";
import type { Activity, ExperimentOutcome } from "@/lib/ember/types";
import { formatPace } from "@/lib/ember/world";
import { cn } from "@/lib/cn";
import { AcroText, Bar, Card, SectionLabel } from "./bits";

const SIDE: Record<-1 | 0 | 1, string> = {
  [-1]: "Ease",
  0: "Quiet",
  1: "Push",
};

function num(n: number | null, digits: number) {
  if (n == null) return "—";
  return digits === 0 ? String(Math.round(n)) : n.toFixed(digits);
}

function shownPace(sec: number, meters: number, units: "lb" | "kg") {
  if (meters <= 0 || sec <= 0) return "—";
  const perKm = sec / (meters / 1000);
  return `${formatPace(units === "lb" ? perKm * 1.609344 : perKm)}/${units === "lb" ? "mi" : "km"}`;
}

export function IfDesk({ input, lab }: { input: LabInput; lab: LabReport }) {
  const units = input.units;
  const [on, setOn] = useState<Record<ModelId, boolean>>(ALL_ON);
  const [scene, setScene] = useState<(typeof SCENES)[number]["id"]>("logged");
  const soreness = latestSoreness(input.checkins, input.today);
  const call = useMemo(() => argue(lab, soreness, on), [lab, soreness, on]);
  const alt = useMemo(() => (scene === "logged" ? lab : buildLab(sceneInput(input, scene))), [scene, input, lab]);
  const warmth = useMemo(() => coals(input), [input]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <SectionLabel>If</SectionLabel>
        <h2 className="mt-2 font-display text-3xl">Argue with the week</h2>
        <p className="mt-2 text-muted">Mute a model and the call moves. The fiction buttons do not save. A trial does, and only when you start one.</p>
      </div>

      <Card hero className="flex flex-col gap-3">
        <SectionLabel>The vote</SectionLabel>
        <p className="font-display text-5xl leading-none text-primary">{call.word}</p>
        <p className="text-muted">{call.line}</p>
        <ul className="flex flex-col gap-2">
          {call.votes.map((item) => {
            const live = on[item.id];
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={live}
                  onClick={() => setOn((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                  className={cn("w-full rounded-2xl px-4 py-3 text-left", live ? "bg-surface" : "bg-bg")}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-2xl">{item.name}</span>
                    <span className="text-xs tracking-widest text-faint uppercase">{live ? SIDE[item.side] : "Muted"}</span>
                  </span>
                  <span className="mt-1 block text-muted">{item.detail}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="flex flex-col gap-3">
        <SectionLabel>Fiction</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {SCENES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={scene === item.id}
              onClick={() => setScene(item.id)}
              className={cn("h-11 rounded-full px-4", scene === item.id ? "bg-raised text-primary" : "bg-bg text-muted")}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Delta label="ACWR" value={`${num(lab.acwr, 2)} → ${num(alt.acwr, 2)}`} />
          <Delta label="Form" value={`${lab.form} → ${alt.form}`} />
          <Delta label="Strain" value={`${num(lab.strain, 0)} → ${num(alt.strain, 0)}`} />
        </div>
        <p className="text-muted">{sceneLine(lab, alt, scene)}</p>
        <p className="text-xs text-faint">
          Add long is an 18 km run today at feel 3. Add sharp is a 5 km in 24:00 at feel 5. Undo and drop erase a real day from the copy only.
        </p>
      </Card>

      <Card className="flex flex-col gap-3">
        <SectionLabel>What’s still warm</SectionLabel>
        {warmth.rows.map((row) => (
          <Bar key={row.id} label={row.label} hint={row.hint} value={row.days == null ? 0 : Math.max(0, 8 - row.days)} max={8} loud={row.days === 0} />
        ))}
        <p className="text-muted">{warmth.line}</p>
      </Card>

      <Tape activities={input.activities} units={units} />
      <Trial today={input.today} />
    </div>
  );
}

function Delta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-faint">
        <AcroText text={label} />
      </div>
      <p className="mt-1 tabular-nums">{value}</p>
    </div>
  );
}

function Tape({ activities, units }: { activities: Activity[]; units: "lb" | "kg" }) {
  const run = [...activities].filter((activity) => activity.sport === "run" && activity.splits.length >= 4).sort((a, b) => b.date.localeCompare(a.date) || b.movingSec - a.movingSec)[0];
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || !run) return;
    const id = window.setInterval(() => {
      setIndex((current) => {
        const next = current < 0 ? 0 : current + 1;
        if (next >= run.splits.length) {
          setPlaying(false);
          return run.splits.length - 1;
        }
        return next;
      });
    }, 700);
    return () => window.clearInterval(id);
  }, [playing, run]);

  if (!run) {
    return (
      <Card>
        <SectionLabel>Tape</SectionLabel>
        <p className="mt-2 text-muted">A run with splits will play back here, kilometer against even pace.</p>
      </Card>
    );
  }

  const paces = run.splits.map((split) => (split.distanceM > 0 ? split.sec / split.distanceM : 0));
  const finite = paces.filter((pace) => pace > 0);
  const slow = Math.max(...finite);
  const fast = Math.min(...finite);
  const even = run.distanceM > 0 ? run.movingSec / run.distanceM : 0;
  const height = (pace: number) => {
    if (slow === fast || pace <= 0) return 56;
    return 18 + ((slow - pace) / (slow - fast)) * 82;
  };
  const current = index >= 0 ? run.splits[index] : null;
  const gap = current && even > 0 && current.distanceM > 0 ? (current.sec / current.distanceM - even) / even : 0;
  const caption =
    current == null
      ? "Press play. Each block is a split. Taller is faster. The line is even pace."
      : Math.abs(gap) < 0.03
        ? `Split ${current.label} is within 3% of even, ${shownPace(current.sec, current.distanceM, units)}.`
        : gap > 0
          ? `Split ${current.label} is ${Math.round(gap * 100)}% slower than even.`
          : `Split ${current.label} is ${Math.round(-gap * 100)}% faster than even.`;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <SectionLabel>Tape</SectionLabel>
        <p className="text-xs text-faint">{run.name}</p>
      </div>
      <div className="relative flex h-28 items-end gap-1">
        <div className="pointer-events-none absolute inset-x-0 border-t border-border" style={{ bottom: `${height(even)}%` }} />
        {run.splits.map((split, i) => (
          <button
            key={`${split.label}-${i}`}
            type="button"
            aria-label={`Split ${split.label}`}
            onClick={() => {
              setPlaying(false);
              setIndex(i);
            }}
            className="flex h-full flex-1 items-end"
          >
            <span
              className={cn(
                "ember-rise block w-full rounded-t-md",
                i === index ? "bg-primary" : (paces[i] ?? 0) > 0 && (paces[i] ?? 0) <= even ? "bg-primary-mute" : "bg-raised",
              )}
              style={{ height: `${height(paces[i] ?? 0)}%`, animationDelay: `${i * 30}ms` }}
            />
          </button>
        ))}
      </div>
      <p>{caption}</p>
      <p className="text-xs text-faint">Even pace {shownPace(run.movingSec, run.distanceM, units)}. Blocks above the line were faster.</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            if (playing) {
              setPlaying(false);
              return;
            }
            setIndex((currentIndex) => (currentIndex < 0 || currentIndex >= run.splits.length - 1 ? 0 : currentIndex));
            setPlaying(true);
          }}
          className="press h-11 flex-1 rounded-full border border-border text-fg"
        >
          {playing ? "Stop" : "Play the tape"}
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setIndex((currentIndex) => {
              const next = currentIndex + 1;
              return next >= run.splits.length ? 0 : next;
            });
          }}
          className="press h-11 rounded-full bg-raised px-4 text-muted"
        >
          Step
        </button>
      </div>
    </Card>
  );
}

function Trial({ today }: { today: string }) {
  const experiments = useEmber((s) => s.experiments ?? []);
  const checkins = useEmber((s) => s.checkins);
  const startExperiment = useEmber((s) => s.startExperiment);
  const endExperiment = useEmber((s) => s.endExperiment);
  const [question, setQuestion] = useState("");
  const [outcome, setOutcome] = useState<ExperimentOutcome>("soreness");
  const [questionBad, setQuestionBad] = useState(false);
  const [shake, setShake] = useState(0);
  const questionRef = useRef<HTMLInputElement>(null);
  const room = experiments.length < 3;

  useEffect(() => {
    const el = questionRef.current;
    if (!el || !shake) return;
    el.classList.remove("ember-shake");
    void el.offsetWidth;
    el.classList.add("ember-shake");
  }, [shake]);

  function begin(text: string, next: ExperimentOutcome) {
    if (!room) {
      toast("Three trials at a time. End one first.");
      return;
    }
    if (!text.trim()) {
      setQuestionBad(true);
      setShake((n) => n + 1);
      toast("Write the question first.");
      return;
    }
    startExperiment({ question: text, outcome: next });
    setQuestion("");
  }

  return (
    <Card className="flex flex-col gap-3">
      <SectionLabel>A trial of one</SectionLabel>
      <p className="text-muted">Baseline is the seven days before the start. The trial is the seven days after. One person, no control group, no p-value.</p>
      {experiments.length === 0 && <p>No trial running.</p>}
      <ul className="flex flex-col gap-3">
        {experiments.map((exp) => {
          const read = readTrial(exp, checkins, today);
          return (
            <li key={exp.id} className="rounded-2xl bg-bg p-4">
              <p className="ember-clamp font-display text-2xl">{exp.question}</p>
              <p className="mt-2 text-muted">{read.line}</p>
              {read.closed && <p className="mt-2">The window is closed. End it, or leave it as a note.</p>}
              <button type="button" onClick={() => endExperiment(exp.id)} className="press mt-3 h-11 text-muted">
                End this trial
              </button>
            </li>
          );
        })}
      </ul>
      {room && (
        <div className="flex flex-col gap-2">
          {TRIAL_PRESETS.map((preset) => (
            <button
              key={preset.question}
              type="button"
              onClick={() => begin(preset.question, preset.outcome)}
              className="press h-11 rounded-full bg-bg px-4 text-left text-muted"
            >
              Start · {preset.question}
            </button>
          ))}
          <label className="mt-1 block">
            <span className="ember-label mb-1.5 block text-xs tracking-widest text-faint uppercase">Your question</span>
            <input
              ref={questionRef}
              value={question}
              aria-invalid={questionBad || undefined}
              onChange={(event) => {
                const next = event.target.value.slice(0, 140);
                setQuestion(next);
                if (next.trim()) setQuestionBad(false);
              }}
              placeholder="If I lift before noon, does readiness rise?"
              className={cn(
                "h-12 w-full rounded-2xl border bg-bg px-3 text-base text-fg outline-none placeholder:text-muted",
                questionBad ? "border-danger" : "border-border",
              )}
            />
          </label>
          <div className="flex gap-2">
            {(
              [
                ["soreness", "Soreness"],
                ["sleep", "Sleep"],
                ["readiness", "Readiness"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={outcome === id}
                onClick={() => setOutcome(id)}
                className={cn("h-11 flex-1 rounded-full", outcome === id ? "bg-raised text-primary" : "bg-bg text-muted")}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => begin(question, outcome)} className="press h-12 rounded-full bg-primary font-medium text-primary-fg">
            Start the trial
          </button>
        </div>
      )}
    </Card>
  );
}
