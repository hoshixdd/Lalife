import { useEffect, useState } from "react";
import type { CelebrateKind } from "@/lib/ember/delight";

const LABEL: Record<CelebrateKind, string> = {
  pr: "PR",
  streak: "Streak",
  goal: "Goal",
};

export function Burst() {
  const [burst, setBurst] = useState<{ id: number; kind: CelebrateKind } | null>(null);

  useEffect(() => {
    const on = (event: Event) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const kind = (event as CustomEvent<CelebrateKind>).detail;
      if (kind !== "pr" && kind !== "streak" && kind !== "goal") return;
      setBurst({ id: Date.now(), kind });
    };
    window.addEventListener("ember-celebrate", on);
    return () => window.removeEventListener("ember-celebrate", on);
  }, []);

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 860);
    return () => window.clearTimeout(timer);
  }, [burst]);

  if (!burst) return null;
  const sparks = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    const radius = 78 + (i % 3) * 16;
    return { x: Math.round(Math.cos(angle) * radius), y: Math.round(Math.sin(angle) * radius) };
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-30" aria-hidden="true">
      {sparks.map((spark, i) => (
        <span
          key={`${burst.id}-${i}`}
          className="ember-spark"
          style={{ ["--bx" as string]: `${spark.x}px`, ["--by" as string]: `${spark.y}px`, animationDelay: `${i * 14}ms` }}
        />
      ))}
      <p key={burst.id} className="ember-pop">
        {LABEL[burst.kind]}
      </p>
    </div>
  );
}
