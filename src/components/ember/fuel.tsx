import { useEffect, useRef, useState } from "react";
import { Apple, ChevronLeft, ChevronRight, Coffee, Moon, Utensils } from "lucide-react";
import { toast } from "sonner";
import { MEAL_PRESETS } from "@/lib/ember/catalog";
import { dayKey, formatDay, shiftDay } from "@/lib/ember/dates";
import { macrosFor } from "@/lib/ember/metrics";
import { useEmber } from "@/lib/ember/store";
import type { MealSlot } from "@/lib/ember/types";
import { cn } from "@/lib/cn";
import { CountUp, Dial, Field, PrimaryButton, SectionLabel, parseNum } from "./bits";

const SLOTS: { id: MealSlot; label: string }[] = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
];

export function Fuel() {
  const meals = useEmber((s) => s.meals);
  const targets = useEmber((s) => s.targets);
  const addMeal = useEmber((s) => s.addMeal);
  const removeMeal = useEmber((s) => s.removeMeal);
  const [date, setDate] = useState(() => dayKey());
  const today = dayKey();
  const macros = macrosFor(meals, date);
  const dayMeals = meals.filter((m) => m.date === date);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slot, setSlot] = useState<MealSlot>("lunch");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [kcal, setKcal] = useState("");
  const [nameBad, setNameBad] = useState(false);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    const openLog = () => setOpen(true);
    window.addEventListener("ember-fuel-log", openLog);
    return () => window.removeEventListener("ember-fuel-log", openLog);
  }, []);

  const suggest = () => {
    const p = parseNum(protein) ?? 0;
    const c = parseNum(carbs) ?? 0;
    const f = parseNum(fat) ?? 0;
    setKcal(String(Math.round(p * 4 + c * 4 + f * 9)));
  };

  return (
    <div className="clay-section clay-fuel flex flex-col gap-6 px-4 pt-6 pb-8">
      <header className="clay-section-heading flex items-end justify-between gap-3">
        <div>
          <h1>Fuel</h1><p>A little nourishment, throughout your day.</p>
          <p className="ember-label mt-1">{date === today ? formatDay(date, "long") : formatDay(date, "short")}</p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setDate(shiftDay(date, -1))}
            className="press flex size-11 items-center justify-center rounded-full bg-surface text-fg"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Next day"
            disabled={date >= today}
            onClick={() => setDate(shiftDay(date, 1))}
            className="press flex size-11 items-center justify-center rounded-full bg-surface text-fg disabled:text-faint"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </header>

      <div className="ember-hero" style={{ ["--tint" as string]: "var(--color-fuel)" }}>
      <Dial
        size={230}
        rings={[{ pct: targets.kcal > 0 ? macros.kcal / targets.kcal : 0, color: "var(--color-fuel)" }]}
        value={date === today ? <CountUp value={Math.max(0, targets.kcal - macros.kcal)} /> : Math.max(0, targets.kcal - macros.kcal)}
        unit="left"
        caption="kcal"
        label={`${Math.max(0, targets.kcal - macros.kcal)} kilocalories remaining of ${targets.kcal}`}
      />
      </div>
      <div className="clay-macros grid grid-cols-3 gap-2">
        <Dial size={84} rings={[{ pct: targets.protein > 0 ? macros.protein / targets.protein : 0, color: "var(--color-fuel)" }]} value={macros.protein} unit="g" caption="Protein" label={`Protein ${macros.protein} of ${targets.protein} grams`} />
        <Dial size={84} rings={[{ pct: targets.carbs > 0 ? macros.carbs / targets.carbs : 0, color: "var(--color-warm)" }]} value={macros.carbs} unit="g" caption="Carbs" label={`Carbs ${macros.carbs} of ${targets.carbs} grams`} />
        <Dial size={84} rings={[{ pct: targets.fat > 0 ? macros.fat / targets.fat : 0, color: "var(--color-move)" }]} value={macros.fat} unit="g" caption="Fat" label={`Fat ${macros.fat} of ${targets.fat} grams`} />
      </div>

      <div>
        <SectionLabel>Quick add</SectionLabel>
        <div className="ember-fade mt-3">
          <div className="ember-noscroll flex gap-2 overflow-x-auto pe-10">
            {MEAL_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  addMeal({ ...preset, date });
                  toast(`Added ${preset.name}`);
                }}
                className="press ember-card w-40 shrink-0 rounded-full p-3 text-left"
              >
                <span className="block text-fg">{preset.name}</span>
                <span className="mt-1 block text-muted tabular-nums">
                  {preset.protein}p · {preset.kcal} kcal
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {dayMeals.length === 0 && <p className="text-muted">Nothing logged. Your first meal starts the ring.</p>}

      <div className="grid grid-cols-2 gap-3">
      {SLOTS.map((slotRow) => {
        const items = dayMeals.filter((m) => m.slot === slotRow.id);
        return (
          <section key={slotRow.id} className={cn("ember-card rounded-3xl p-4", items.length > 1 && "col-span-2")}>
            <div className="flex items-center justify-between gap-2">
              <SectionLabel>{slotRow.label}</SectionLabel>
              <Plate slot={slotRow.id} />
            </div>
            {items.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Open</p>
            ) : (
              <ul className="mt-2 flex flex-col">
                {items.map((m) => (
                  <MealRow key={m.id} name={m.name} slot={slotRow.id} detail={`${m.protein}p · ${m.carbs}c · ${m.fat}f · ${m.kcal} kcal`} onRemove={() => removeMeal(m.id)} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
      </div>

      <button type="button" onClick={() => setOpen((v) => !v)} className="text-sm text-primary">
        {open ? "Close custom meal" : "Custom meal"}
      </button>
      {open && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) {
              setNameBad(true);
              setShake((n) => n + 1);
              toast("Give the meal a name.");
              return;
            }
            const p = parseNum(protein) ?? 0;
            const c = parseNum(carbs) ?? 0;
            const f = parseNum(fat) ?? 0;
            const k = parseNum(kcal) ?? Math.round(p * 4 + c * 4 + f * 9);
            addMeal({
              date,
              slot,
              name: name.trim(),
              protein: p,
              carbs: c,
              fat: f,
              kcal: k,
            });
            setName("");
            setProtein("");
            setCarbs("");
            setFat("");
            setKcal("");
            setOpen(false);
            toast("Meal logged.");
          }}
        >
          <Field
            label="Name"
            value={name}
            invalid={nameBad}
            shake={shake}
            onChange={(value) => {
              setName(value);
              if (value.trim()) setNameBad(false);
            }}
            placeholder="Leftover pasta"
          />
          <div className="grid grid-cols-2 gap-2">
            {SLOTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlot(s.id)}
                className={
                  slot === s.id
                    ? "h-11 rounded-full bg-raised text-primary"
                    : "h-11 rounded-full bg-surface text-muted"
                }
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Protein g" value={protein} onChange={setProtein} inputMode="decimal" />
            <Field label="Carbs g" value={carbs} onChange={setCarbs} inputMode="decimal" />
            <Field label="Fat g" value={fat} onChange={setFat} inputMode="decimal" />
            <Field label="Kcal" value={kcal} onChange={setKcal} inputMode="decimal" placeholder="Auto" />
          </div>
          <button type="button" onClick={suggest} className="text-left text-sm text-muted">
            Estimate calories from macros
          </button>
          <PrimaryButton type="submit">Log meal</PrimaryButton>
        </form>
      )}
    </div>
  );
}

function Plate({ slot }: { slot: MealSlot }) {
  const tone = slot === "breakfast" ? "var(--color-warm)" : slot === "snack" ? "var(--color-habit)" : "var(--color-fuel)";
  return (
    <svg viewBox="0 0 64 64" className="size-12 shrink-0" aria-hidden="true">
      <circle cx="32" cy="34" r="22" fill="none" stroke={tone} strokeWidth="3" />
      <circle cx="32" cy="34" r="14" fill={tone} opacity="0.18" />
      {slot === "breakfast" && <ellipse cx="32" cy="34" rx="8" ry="6" fill={tone} />}
      {slot === "lunch" && <path d="M24 34h16M32 26v16" stroke={tone} strokeWidth="3" strokeLinecap="round" />}
      {slot === "dinner" && <path d="M22 36c4 6 16 6 20 0" fill="none" stroke={tone} strokeWidth="3" strokeLinecap="round" />}
      {slot === "snack" && <circle cx="32" cy="34" r="4" fill={tone} />}
    </svg>
  );
}

function MealRow({
  name,
  slot,
  detail,
  onRemove,
}: {
  name: string;
  slot: MealSlot;
  detail: string;
  onRemove: () => void;
}) {
  const icons = { breakfast: Coffee, lunch: Utensils, dinner: Moon, snack: Apple };
  const Icon = icons[slot];
  const [x, setX] = useState(0);
  const start = useRef(0);
  return (
    <li className="relative overflow-hidden border-t border-border">
      <div className="absolute inset-y-0 right-0 flex w-24 items-center justify-center bg-[var(--color-move)] font-semibold text-white">
        Remove
      </div>
      <div
        className="relative flex items-center gap-3 py-3"
        style={{ transform: `translateX(${x}px)` }}
        onPointerDown={(e) => {
          start.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          setX(Math.min(0, Math.max(-96, e.clientX - start.current)));
        }}
        onPointerUp={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          if (x < -72) onRemove();
          setX(0);
        }}
      >
        <Icon className="size-5 shrink-0 text-[var(--color-fuel)]" strokeWidth={1.75} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p>{name}</p>
          <p className="text-muted tabular-nums">{detail}</p>
        </div>
        <button type="button" onClick={onRemove} aria-label={`Remove ${name}`} className="press size-11 text-sm text-muted">
          ✕
        </button>
      </div>
    </li>
  );
}
