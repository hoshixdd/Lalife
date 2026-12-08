import { useEffect, useState } from "react";
import { dayKey } from "@/lib/ember/dates";
import { useEmber } from "@/lib/ember/store";

import type { CompanionMood } from "./companion";

export function useFocusSnapshot() {
  const [focus, setFocus] = useState<{ endsAt: number; title: string } | null>(null);
  useEffect(() => {
    const read = () => {
      try {
        const raw = JSON.parse(localStorage.getItem("lalife-focus-v1") || "null");
        setFocus(
          raw &&
            Number.isFinite(raw.endsAt) &&
            raw.endsAt > Date.now() &&
            raw.endsAt <= Date.now() + 3000000
            ? {
                endsAt: raw.endsAt,
                title: typeof raw.title === "string" ? raw.title : "One thing at a time",
              }
            : null,
        );
      } catch {
        setFocus(null);
      }
    };
    read();
    const id = window.setInterval(read, 1000);
    window.addEventListener("ember-focus-change", read);
    window.addEventListener("storage", read);
    return () => {
      clearInterval(id);
      window.removeEventListener("ember-focus-change", read);
      window.removeEventListener("storage", read);
    };
  }, []);
  return focus;
}

export function useCompanionMood(): CompanionMood {
  const tasks = useEmber((s) => s.tasks);
  const sessions = useEmber((s) => s.focusHistory);
  const focus = useFocusSnapshot();
  const [hour, setHour] = useState(12);
  useEffect(() => {
    const read = () => setHour(new Date().getHours());
    read();
    const id = setInterval(read, 60000);
    return () => clearInterval(id);
  }, []);
  if (focus) return "focus";
  if (hour >= 21 || hour < 6) return "sleep";
  const today = dayKey(new Date());
  if (
    tasks.some((t) => t.completedAt && !t.skipped && dayKey(new Date(t.completedAt)) === today) ||
    sessions.some((s) => dayKey(new Date(s.completedAt)) === today)
  )
    return "celebrate";
  return "wave";
}

export function openFocus() {
  useEmber.getState().setTab("tasks");
  window.dispatchEvent(new Event("ember-open-focus"));
}
