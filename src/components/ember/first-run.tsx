import { useEffect, useState } from "react";
import { toast } from "sonner";
import { GOAL_LABEL } from "@/lib/ember/catalog";
import { useEmber } from "@/lib/ember/store";
import type { Goal, Unit } from "@/lib/ember/types";
import { cn } from "@/lib/cn";
import { Card, Field, PrimaryButton, SectionLabel } from "./bits";

const GOALS: Goal[] = ["strength", "lean", "endurance", "consistency"];

export function FirstRun() {
  const usingSample = useEmber((s) => s.usingSample);
  const startFresh = useEmber((s) => s.startFresh);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [intention, setIntention] = useState("Show up, even if it’s short.");
  const [units, setUnits] = useState<Unit>("lb");
  const [goal, setGoal] = useState<Goal>("consistency");
  const [nameBad, setNameBad] = useState(false);
  const [shake, setShake] = useState(0);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("ember-skip-intro") === "1") setSkipped(true);
    } catch {
      /* private mode */
    }
  }, []);

  if (!usingSample || skipped) return null;

  const skip = () => {
    try {
      sessionStorage.setItem("ember-skip-intro", "1");
    } catch {
      /* private mode */
    }
    setSkipped(true);
  };

  if (step === 0) {
    return (
      <div className="ember-card flex items-center gap-3 rounded-3xl px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Make this log yours</p>
          <p className="text-muted">Alex’s sample month is still on this phone.</p>
        </div>
        <button type="button" onClick={() => setStep(1)} className="press h-11 shrink-0 font-semibold text-primary">
          Start
        </button>
        <button type="button" onClick={skip} className="press h-11 shrink-0 text-muted">
          Skip
        </button>
      </div>
    );
  }

  if (step === 1) {
    return (
      <Card hero>
        <SectionLabel>Step 2 of 3</SectionLabel>
        <h2 className="mt-1 font-display text-3xl">What should we call you?</h2>
        <div className="mt-4 flex flex-col gap-3">
          <Field
            label="Name"
            value={name}
            invalid={nameBad}
            shake={shake}
            placeholder="Your name"
            onChange={(value) => {
              setName(value);
              if (value.trim()) setNameBad(false);
            }}
          />
          <p className="ember-label text-xs tracking-wide text-faint uppercase">Units</p>
          <div className="grid grid-cols-2 gap-2">
            {(["lb", "kg"] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => setUnits(unit)}
                className={cn("h-11 rounded-full", units === unit ? "bg-surface text-primary" : "bg-surface text-muted")}
              >
                {unit === "lb" ? "Pounds" : "Kilograms"}
              </button>
            ))}
          </div>
          <PrimaryButton
            onClick={() => {
              if (!name.trim()) {
                setNameBad(true);
                setShake((n) => n + 1);
                toast("Add a name first.");
                return;
              }
              setStep(2);
            }}
          >
            Next
          </PrimaryButton>
          <button type="button" onClick={skip} className="press h-11 text-muted">
            Skip
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card hero>
      <SectionLabel>Step 3 of 3</SectionLabel>
      <h2 className="mt-1 font-display text-3xl">What matters most?</h2>
      <div className="mt-4 flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          {GOALS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setGoal(item)}
              className={cn("h-11 rounded-2xl", goal === item ? "bg-surface text-primary" : "bg-surface text-muted")}
            >
              {GOAL_LABEL[item]}
            </button>
          ))}
        </div>
        <Field label="A line to keep" value={intention} onChange={setIntention} />
        <p className="text-muted">This clears the sample week. After that, only what you log is here.</p>
        <PrimaryButton
          onClick={() => {
            startFresh({ name: name.trim(), units, goal, intention });
            toast("Clean slate. The day is yours.");
          }}
        >
          Start fresh
        </PrimaryButton>
        <button type="button" onClick={skip} className="press h-11 text-muted">
          Skip
        </button>
      </div>
    </Card>
  );
}
