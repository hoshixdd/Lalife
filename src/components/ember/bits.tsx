import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X, Flame as FlameIcon } from "./icons";
import { cn } from "@/lib/cn";

const GLOSS: Record<string, string> = {
  ACWR: "Acute load divided by the chronic average. A spike detector, not a diagnosis.",
  VDOT: "Daniels’ fitness number from a hard effort. An easy run makes it too low.",
  TRIMP: "Training impulse. Minutes times how hard the heart rate was.",
  RPE: "How hard the session felt. It is not a measured watt.",
  "1RM": "The most you could lift for a single rep.",
  e1RM: "A one-rep max estimated from a heavier set you did lift.",
};

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="ember-label">{children}</p>;
}

export function Flame({ days = 1 }: { days?: number }) {
  const size = days >= 30 ? 72 : days >= 7 ? 52 : 36;
  return <FlameIcon className="ember-flame inline-block" size={size} aria-hidden="true" />;
}

export function Card({
  children,
  className,
  hero = false,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  hero?: boolean;
} & HTMLAttributes<HTMLElement>) {
  return (
    <section {...rest} className={cn("ember-card rounded-3xl p-5", hero && "ring-1 ring-[color-mix(in_srgb,var(--color-primary)_40%,transparent)]", className)}>
      {children}
    </section>
  );
}

export function PrimaryButton({
  children,
  onClick,
  type = "button",
  disabled,
  tone = "fill",
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  tone?: "fill" | "quiet";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "press flex h-14 w-full items-center justify-center rounded-full px-5 text-base font-semibold",
        disabled && "opacity-45",
        tone === "quiet" ? "border border-white/15 bg-transparent text-fg shadow-none" : "glass-cta",
      )}
    >
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex h-11 items-center justify-center rounded-full px-4 text-base text-muted">
      {children}
    </button>
  );
}

export function haptic(ms = 10) {
  if (typeof window === "undefined") return;
  const now = Date.now();
  if (now - lastHaptic < 90) return;
  lastHaptic = now;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof navigator.vibrate === "function") navigator.vibrate(ms);
}

let lastHaptic = 0;

export function readyColor(score: number | null) {
  if (score == null) return "var(--color-faint)";
  if (score < 40) return "var(--color-ready-lo)";
  if (score < 70) return "var(--color-ready-mid)";
  return "var(--color-ready-hi)";
}

export function Dial({
  size = 220,
  rings,
  value,
  unit,
  caption,
  label,
}: {
  size?: number;
  rings: { pct: number; color: string }[];
  value: ReactNode;
  unit?: string;
  caption?: string;
  label: string;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem("ember-rings") === "1";
    } catch {
      seen = false;
    }
    if (reduce || seen) {
      setOn(true);
      return;
    }
    const id = requestAnimationFrame(() => setOn(true));
    try {
      sessionStorage.setItem("ember-rings", "1");
    } catch {
      /* private mode */
    }
    return () => cancelAnimationFrame(id);
  }, []);
  const thickness = Math.max(12, Math.round(size * (rings.length > 1 ? 0.07 : 0.085)));
  const gap = rings.length > 1 ? 8 : 0;
  return (
    <div className="relative mx-auto shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      {rings.map((ring, i) => {
        const inset = i * (thickness + gap);
        const pct = Math.max(0, Math.min(1, ring.pct || 0));
        const angle = (on ? pct : 0) * 360;
        const radius = (size - inset * 2) / 2 - thickness / 2;
        const rad = ((pct * 360 - 90) * Math.PI) / 180;
        const cx = size / 2 + Math.cos(rad) * radius;
        const cy = size / 2 + Math.sin(rad) * radius;
        return (
          <div key={i}>
            <div
              className="ember-arc absolute rounded-full"
              style={
                {
                  inset,
                  "--arc": `${angle}deg`,
                  "--arc-color": ring.color,
                  WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${thickness}px), #000 calc(100% - ${thickness - 0.5}px))`,
                  mask: `radial-gradient(farthest-side, transparent calc(100% - ${thickness}px), #000 calc(100% - ${thickness - 0.5}px))`,
                } as CSSProperties
              }
            />
            {on && pct > 0.04 && (
              <span
                className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ left: cx, top: cy, background: ring.color, boxShadow: `0 0 14px 3px ${ring.color}` }}
              />
            )}
          </div>
        );
      })}
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center">
        <p className={size < 160 ? "dial-num" : "hero-num"}>
          {value}
          {unit ? <span className="hero-unit">{unit}</span> : null}
        </p>
        {caption ? <p className={cn("ember-label", size < 160 ? "dial-caption" : "mt-3")}>{caption}</p> : null}
      </div>
    </div>
  );
}

export function Bar({
  label,
  hint,
  value,
  max,
  loud = false,
  color,
}: {
  label: string;
  hint: string;
  value: number;
  max: number;
  loud?: boolean;
  color?: string;
}) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <span className="font-medium">{label}</span>
        <span className="text-sm text-muted tabular-nums whitespace-nowrap">{hint}</span>
      </div>
      <div className="meter h-1.5 overflow-hidden rounded-full" aria-hidden="true">
        <div
          className={cn("ember-bar h-full origin-left rounded-full", !color && (loud ? "bg-primary" : "bg-primary-mute"))}
          style={{ transform: `scaleX(${pct / 100})`, background: color }}
        />
      </div>
    </div>
  );
}

export function DrawBars({ values, label, color = "var(--color-move)" }: { values: number[]; label: string; color?: string }) {
  const peak = Math.max(1, ...values);
  const [active, setActive] = useState<number | null>(null);
  const pick = (index: number) => {
    setActive((prev) => {
      if (prev !== index) haptic(10);
      return index;
    });
  };
  return (
    <div
      className="relative flex h-24 items-end gap-1"
      role="img"
      aria-label={label}
      onPointerLeave={() => setActive(null)}
    >
      {active != null && (
        <p className="glass glass-thin absolute -top-1 left-1/2 z-10 -translate-x-1/2 rounded-full px-3 py-1 text-sm tabular-nums">
          {values[active]}
        </p>
      )}
      {values.map((n, i) => (
        <button
          key={i}
          type="button"
          className="flex h-full min-h-11 flex-1 items-end"
          aria-label={`${label}, point ${i + 1}, ${n}`}
          onPointerEnter={() => pick(i)}
          onPointerMove={() => pick(i)}
          onFocus={() => pick(i)}
        >
          <span
            className={cn("ember-rise block w-full rounded-t-md", i !== values.length - 1 && "opacity-55")}
            style={{
              height: `${Math.max(n > 0 ? 8 : 4, (n / peak) * 100)}%`,
              background: i === values.length - 1 || i === active ? color : "oklch(1 0 0 / 0.45)",
              animationDelay: `${i * 30}ms`,
            }}
          />
        </button>
      ))}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("ember-skeleton rounded-2xl", className)} aria-hidden="true" />;
}

export function CountUp({ value, digits = 0 }: { value: number; digits?: number }) {
  const [shown, setShown] = useState(value);
  const played = useRef(false);
  const ready = useRef(false);

  useLayoutEffect(() => {
    if (played.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      played.current = true;
      return;
    }
    played.current = true;
    const to = value;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 400);
      const eased = 1 - (1 - p) ** 3;
      setShown(to * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    setShown(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  useEffect(() => {
    if (!played.current) return;
    if (!ready.current) {
      ready.current = true;
      return;
    }
    setShown(value);
  }, [value]);

  const text = digits > 0 ? shown.toFixed(digits) : String(Math.round(shown));
  return <span aria-label={digits > 0 ? value.toFixed(digits) : String(Math.round(value))}>{text}</span>;
}

export function AcroText({ text }: { text: string }) {
  const parts = text.split(/(\b(?:ACWR|VDOT|TRIMP|RPE|1RM|e1RM)\b)/g);
  return (
    <>
      {parts.map((part, i) => {
        const gloss = GLOSS[part];
        if (!gloss) return <span key={i}>{part}</span>;
        return <Acro key={i} term={part} gloss={gloss} />;
      })}
    </>
  );
}

function Acro({ term, gloss }: { term: string; gloss: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button type="button" className="ember-acro press text-faint" aria-expanded={open} title={gloss} onClick={() => setOpen((v) => !v)}>
        {term}
      </button>
      {open && (
        <span role="tooltip" className="absolute top-full left-0 z-20 mt-1 w-56 rounded-2xl bg-raised px-3 py-2 text-left text-base text-fg normal-case">
          {gloss}
        </span>
      )}
    </span>
  );
}

function rubber(dy: number) {
  if (dy >= 0) {
    const limit = 280;
    if (dy < limit) return dy;
    return limit + (dy - limit) * 0.22;
  }
  return Math.max(-56, dy * 0.22);
}

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [snap, setSnap] = useState<"half" | "full">("full");
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = document.querySelector<HTMLElement>('#ember-sheet-root [role="dialog"]');
    if (!panel) return;
    const root = document.getElementById("ember-sheet-root");
    const phone = root?.parentElement;
    const frame = phone?.parentElement;
    const siblings = [
      ...Array.from(phone?.children ?? []).filter((el)=>el!==root),
      ...Array.from(frame?.children ?? []).filter((el)=>el!==phone),
    ].filter((el): el is HTMLElement => el instanceof HTMLElement);
    const originalInert = siblings.map((el)=>({el,inert:el.inert}));
    siblings.forEach((el)=>{el.inert=true;});

    const controls = () => [...panel.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]')].filter((el)=>el.offsetParent!==null);
    if (!panel.contains(document.activeElement)) controls()[0]?.focus();
    const trap = (e: KeyboardEvent) => {
      if(e.key !== "Tab") return;
      const items=controls();const first=items[0];const last=items[items.length-1];
      if(!first){e.preventDefault();return;}
      if(e.shiftKey && (document.activeElement===first || !panel.contains(document.activeElement))){e.preventDefault();last.focus();}
      else if(!e.shiftKey && (document.activeElement===last || !panel.contains(document.activeElement))){e.preventDefault();first.focus();}
    };
    document.addEventListener("keydown",trap);
    return () => {document.removeEventListener("keydown",trap);originalInert.forEach(({el,inert})=>{el.inert=inert;});if(previous?.isConnected && !previous.closest('[role="dialog"]'))previous.focus();else [...document.querySelectorAll<HTMLElement>('[role="tab"][aria-selected="true"]')].find((el)=>el.offsetParent!==null)?.focus();};
  }, [open]);


  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setOffset(0);
      setDragging(false);
      setSnap("full");
    }
  }, [open]);

  if (!open) return null;
  const root = document.getElementById("ember-sheet-root");
  if (!root) return null;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return createPortal(
    <div className="pointer-events-auto absolute inset-0 flex flex-col justify-end">
      <button type="button" aria-label="Close" className="ember-scrim absolute inset-0 bg-black/35" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-snap={snap}
        className={cn("sheet-panel glass glass-thick safe-bottom relative z-10 overflow-y-auto rounded-t-3xl px-4 pt-2 pb-4", !dragging && offset === 0 && snap === "full" && "ember-sheet")}
        style={
          reduced
            ? undefined
            : {
                transform: `translateY(${offset}px)`,
                transition: dragging ? "none" : "transform 280ms cubic-bezier(0.32, 0.72, 0, 1)",
              }
        }
      >
        <SheetDrag
          onClose={onClose}
          reduced={reduced}
          snap={snap}
          setSnap={setSnap}
          setOffset={setOffset}
          setDragging={setDragging}
        />
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl text-fg">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="press flex size-11 items-center justify-center rounded-full bg-raised text-muted"
          >
            <X className="size-5" strokeWidth={1.75} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    root,
  );
}

function travel(dy: number, snap: "half" | "full") {
  if (dy >= 0) return rubber(dy);
  if (snap === "half") return Math.max(-180, dy);
  return Math.max(-40, dy * 0.25);
}

function SheetDrag({
  onClose,
  reduced,
  snap,
  setSnap,
  setOffset,
  setDragging,
}: {
  onClose: () => void;
  reduced: boolean;
  snap: "half" | "full";
  setSnap: (snap: "half" | "full") => void;
  setOffset: (n: number) => void;
  setDragging: (v: boolean) => void;
}) {
  const origin = useRef({ y: 0, t: 0 });
  const snapRef = useRef(snap);
  snapRef.current = snap;

  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    origin.current = { y: event.clientY, t: event.timeStamp };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || reduced) return;
    setOffset(travel(event.clientY - origin.current.y, snapRef.current));
  };

  const up = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const dy = event.clientY - origin.current.y;
    const dt = Math.max(1, event.timeStamp - origin.current.t);
    const vel = dy / dt;
    setDragging(false);
    const current = snapRef.current;
    if (current === "full") {
      if (dy > 210 || vel > 0.85) {
        onClose();
        return;
      }
      if (dy > 64) {
        setSnap("half");
        setOffset(0);
        return;
      }
    } else {
      if (dy < -48 || vel < -0.4) {
        setSnap("full");
        setOffset(0);
        return;
      }
      if (dy > 88 || vel > 0.65) {
        onClose();
        return;
      }
    }
    setOffset(0);
  };

  return (
    <div
      className="flex min-h-11 touch-none items-center justify-center"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      aria-hidden="true"
    >
      <span className="h-1 w-10 rounded-full bg-border" />
    </div>
  );
}

export function ScoreDots({
  label,
  low,
  high,
  value,
  onChange,
}: {
  label: string;
  low: string;
  high: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2">{label}</legend>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-pressed={n === value}
            className={cn(
              "press h-11 rounded-2xl border text-base tabular-nums",
              n === value ? "border-primary bg-primary-soft text-fg" : "border-border bg-raised text-muted",
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-faint">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </fieldset>
  );
}

export function Field({
  label,
  value,
  onChange,
  inputMode = "text",
  placeholder,
  invalid = false,
  shake = 0,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  inputMode?: "text" | "decimal" | "numeric";
  placeholder?: string;
  invalid?: boolean;
  shake?: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !shake) return;
    el.classList.remove("ember-shake");
    void el.offsetWidth;
    el.classList.add("ember-shake");
  }, [shake]);

  return (
    <label className="block">
      <span className="ember-label mb-2 block">{label}</span>
      <input
        ref={ref}
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        autoComplete="off"
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-12 w-full rounded-2xl border bg-raised px-3 text-base text-fg outline-none placeholder:text-muted",
          invalid ? "border-danger" : "border-border",
        )}
      />
    </label>
  );
}

export function parseNum(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}
