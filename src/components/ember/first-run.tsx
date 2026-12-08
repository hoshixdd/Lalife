import { useEffect, useState } from "react";
import { toast } from "sonner";
import { GOAL_LABEL } from "@/lib/ember/catalog";
import { useEmber } from "@/lib/ember/store";
import type { Goal, Unit } from "@/lib/ember/types";
import { Field, PrimaryButton, Sheet } from "./bits";
import { Companion } from "./companion";

const GOALS: Goal[] = ["consistency", "strength", "lean", "endurance"];

export function FirstRun() {
  const usingSample = useEmber((s) => s.usingSample);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [units, setUnits] = useState<Unit>("lb");
  const [goal, setGoal] = useState<Goal>("consistency");
  const [intention, setIntention] = useState("A little progress, at my own pace.");
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    try {
      setSkipped(sessionStorage.getItem("ember-skip-intro") === "1");
    } catch {
      /* private mode */
    }
  }, []);
  useEffect(() => {
    const show = () => {
      setSkipped(false);
      setOpen(true);
    };
    window.addEventListener("ember-personalize", show);
    return () => window.removeEventListener("ember-personalize", show);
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
  return (
    <>
      <section className="welcome-invite" aria-label="Welcome to your space">
        <Companion decorative />
        <div>
          <h2>A space that feels like you.</h2>
          <p>You’re exploring Alex’s sample health logs. Make a fresh start when you’re ready.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="task-small-action" onClick={() => setOpen(true)}>
              Make it mine
            </button>
            <button type="button" className="min-h-11 text-sm text-muted" onClick={skip}>
              Keep exploring
            </button>
          </div>
        </div>
      </section>
      <Sheet
        title={step === 1 ? "Let’s make you at home" : "What matters to you?"}
        open={open}
        onClose={() => setOpen(false)}
      >
        <form
          className="welcome-form flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 1) {
              if (name.trim()) setStep(2);
              return;
            }
            if (!name.trim()) return;
            useEmber.getState().personalize({ name: name.trim(), units, goal, intention });
            toast("Welcome home. The day is yours.");
          }}
        >
          <p className="text-sm text-muted">{step} of 2 · Private, saved on this device</p>
          {step === 1 ? (
            <>
              <Field
                label="Your name"
                value={name}
                onChange={(v) => setName(v.slice(0, 60))}
                placeholder="What should we call you?"
              />
              <p className="text-sm text-muted">Use any name that feels right.</p>
              <fieldset>
                <legend>Weight units</legend>
                <div className="welcome-choices">
                  {(["lb", "kg"] as Unit[]).map((u) => (
                    <button
                      type="button"
                      key={u}
                      aria-pressed={units === u}
                      onClick={() => setUnits(u)}
                    >
                      {u === "lb" ? "Pounds" : "Kilograms"}
                    </button>
                  ))}
                </div>
              </fieldset>
              <PrimaryButton type="submit" disabled={!name.trim()}>
                Continue
              </PrimaryButton>
            </>
          ) : (
            <>
              <fieldset>
                <legend>A little direction</legend>
                <div className="welcome-choices">
                  {GOALS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={goal === g}
                      onClick={() => setGoal(g)}
                    >
                      {GOAL_LABEL[g]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Field
                label="A line for yourself"
                value={intention}
                onChange={(v) => setIntention(v.slice(0, 200))}
              />
              <p className="text-sm text-muted">
                This replaces the sample health logs with empty logs and starter habits. Your tasks,
                lists, routines, and focus history stay with you. You can change your choices in
                You.
              </p>
              <PrimaryButton type="submit">Create my space</PrimaryButton>
              <button type="button" className="min-h-11 text-muted" onClick={() => setStep(1)}>
                Back
              </button>
            </>
          )}
        </form>
      </Sheet>
    </>
  );
}
