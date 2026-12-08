import { flushSync } from "react-dom";
import { useEffect, useState } from "react";
import { useEmber } from "@/lib/ember/store";
import { searchLife, type SearchHit } from "@/lib/ember/life-hub";
import { Search, ArrowUpRight } from "./icons";
import { Sheet } from "./bits";

export function LifeSearch() {
  const state = useEmber();
  const resting = Boolean(state.rest);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const hits = searchLife(state, query);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "f" &&
        !document.querySelector('[role="dialog"]')
      ) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const visit = (hit: SearchHit) => {
    flushSync(() => {
      setOpen(false);
      state.setTab(hit.tab);
    });
    window.dispatchEvent(new CustomEvent("ember-search-result", { detail: hit }));
  };

  return (
    <>
      <button
        type="button"
        className={`life-search-trigger${resting ? " above-rest" : ""}`}
        aria-label="Search everything"
        aria-keyshortcuts="Control+Shift+f Meta+Shift+f"
        onClick={() => setOpen(true)}
      >
        <Search size={18} />
        <span>Search</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Find a little something">
        <section className="hub-form" aria-label="Search your logs">
          <label className="task-field">
            <span>Search tasks, routines, workouts, and meals</span>
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="A task, a meal, a memory…"
            />
          </label>
          <p className="text-xs text-muted" role="status">
            {!query.trim()
              ? "Your records stay on this device."
              : hits.length
                ? hits.length === 60
                  ? "Showing 60 results. Refine your search for more."
                  : `${hits.length} ${hits.length === 1 ? "result" : "results"}`
                : "Nothing found yet. Try a different word or date."}
          </p>
          <ul className="life-search-results">
            {hits.map((hit) => (
              <li key={`${hit.kind}-${hit.id}`}>
                <button type="button" onClick={() => visit(hit)}>
                  <span>
                    <small>{hit.kind}</small>
                    <strong>{hit.title}</strong>
                    <small>{hit.detail}</small>
                  </span>
                  <ArrowUpRight size={17} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </Sheet>
    </>
  );
}
