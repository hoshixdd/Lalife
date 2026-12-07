import { useState } from "react";
import { toast } from "sonner";
import { GOAL_LABEL, measureUnit } from "@/lib/ember/catalog";
import { dayKey } from "@/lib/ember/dates";
import { readiness } from "@/lib/ember/metrics";
import { useEmber } from "@/lib/ember/store";
import type { Goal, Unit } from "@/lib/ember/types";
import { cn } from "@/lib/cn";
import { Field, PrimaryButton, ScoreDots, Sheet, parseNum } from "./bits";

const GOALS: Goal[] = ["strength", "lean", "endurance", "consistency"];

export function FreshSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <FreshForm onClose={onClose} />;
}

function FreshForm({ onClose }: { onClose: () => void }) {
  const profile = useEmber((s) => s.profile);
  const startFresh = useEmber((s) => s.startFresh);
  const [name, setName] = useState("");
  const [intention, setIntention] = useState("Show up, even if it’s short.");
  const [units, setUnits] = useState<Unit>(profile.units);
  const [goal, setGoal] = useState<Goal>("consistency");

  return (
    <Sheet open title="Make it yours" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          startFresh({ name, units, goal, intention });
          toast("Clean slate. The day is yours.");
          onClose();
        }}
      >
        <Field label="What should we call you?" value={name} onChange={setName} placeholder="Your name" />
        <Field label="A line to keep" value={intention} onChange={setIntention} />
        <div>
          <p className="mb-1.5 text-xs tracking-wide text-faint uppercase">Units</p>
          <div className="grid grid-cols-2 gap-2 rounded-full bg-raised p-1">
            {(["lb", "kg"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnits(u)}
                className={cn("ember-chip h-11 rounded-full text-sm", units === u ? "bg-raised text-primary" : "text-muted")}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs tracking-wide text-faint uppercase">What matters most</p>
          <div className="grid grid-cols-2 gap-2">
            {GOALS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGoal(g)}
                className={cn(
                  "h-11 rounded-2xl border text-sm",
                  goal === g ? "border-primary bg-primary-soft text-fg" : "border-border text-muted",
                )}
              >
                {GOAL_LABEL[g]}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted">This clears the sample week. Logs stay on this phone after that.</p>
        <PrimaryButton type="submit">Start fresh</PrimaryButton>
      </form>
    </Sheet>
  );
}

export function CheckInSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <CheckInForm onClose={onClose} />;
}

function CheckInForm({ onClose }: { onClose: () => void }) {
  const existing = useEmber((s) => s.checkins.find((c) => c.date === dayKey()));
  const saveCheckin = useEmber((s) => s.saveCheckin);
  const [sleep, setSleep] = useState(existing ? String(existing.sleep) : "7.5");
  const [energy, setEnergy] = useState(existing?.energy ?? 3);
  const [mood, setMood] = useState(existing?.mood ?? 3);
  const [soreness, setSoreness] = useState(existing?.soreness ?? 2);
  const [note, setNote] = useState(existing?.note ?? "");

  return (
    <Sheet open title="How you feel" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const hours = parseNum(sleep);
          const entry = {
            date: dayKey(),
            sleep: hours == null ? 0 : Math.max(0, Math.min(14, hours)),
            energy,
            mood,
            soreness,
            note: note.trim(),
          };
          saveCheckin(entry);
          toast(readiness(entry) < 55 || soreness >= 4 ? "Rough day. The next hard session is a walk." : "Checked in.");
          onClose();
        }}
      >
        <Field label="Sleep, hours" value={sleep} onChange={setSleep} inputMode="decimal" />
        <ScoreDots label="Energy" low="Flat" high="Wired" value={energy} onChange={setEnergy} />
        <ScoreDots label="Mood" low="Heavy" high="Light" value={mood} onChange={setMood} />
        <ScoreDots label="Soreness" low="Fresh" high="Wrecked" value={soreness} onChange={setSoreness} />
        <label className="block">
          <span className="mb-1.5 block text-xs tracking-wide text-faint uppercase">Note</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className="w-full rounded-2xl border border-border bg-raised px-3 py-3 text-base text-fg outline-none"
          />
        </label>
        <PrimaryButton type="submit">Save check-in</PrimaryButton>
      </form>
    </Sheet>
  );
}

export function BodySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <BodyForm onClose={onClose} />;
}

function BodyForm({ onClose }: { onClose: () => void }) {
  const units = useEmber((s) => s.profile.units);
  const existing = useEmber((s) => s.body.find((b) => b.date === dayKey()));
  const saveBody = useEmber((s) => s.saveBody);
  const mu = measureUnit(units);
  const [weight, setWeight] = useState(existing?.weight != null ? String(existing.weight) : "");
  const [waist, setWaist] = useState(existing?.waist != null ? String(existing.waist) : "");
  const [chest, setChest] = useState(existing?.chest != null ? String(existing.chest) : "");
  const [hips, setHips] = useState(existing?.hips != null ? String(existing.hips) : "");
  const [arm, setArm] = useState(existing?.arm != null ? String(existing.arm) : "");

  return (
    <Sheet open title="Body" onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          saveBody({
            date: dayKey(),
            weight: parseNum(weight),
            waist: parseNum(waist),
            chest: parseNum(chest),
            hips: parseNum(hips),
            arm: parseNum(arm),
          });
          toast("Body log saved.");
          onClose();
        }}
      >
        <Field label={`Weight (${units})`} value={weight} onChange={setWeight} inputMode="decimal" />
        <Field label={`Waist (${mu})`} value={waist} onChange={setWaist} inputMode="decimal" />
        <Field label={`Chest (${mu})`} value={chest} onChange={setChest} inputMode="decimal" />
        <Field label={`Hips (${mu})`} value={hips} onChange={setHips} inputMode="decimal" />
        <Field label={`Arm (${mu})`} value={arm} onChange={setArm} inputMode="decimal" />
        <p className="text-sm text-muted">Leave a line blank if you didn’t measure it.</p>
        <PrimaryButton type="submit">Save</PrimaryButton>
      </form>
    </Sheet>
  );
}
