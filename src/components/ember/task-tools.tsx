import { useTaskLists } from "@/lib/ember/use-task-lists";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pencil, Trash2, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { useEmber } from "@/lib/ember/store";
import { taskCalendarDates, taskOverlaps, type LifeTask } from "@/lib/ember/tasks";
import { dayKey, formatDay, parseDay, shiftDay } from "@/lib/ember/dates";
import { cn } from "@/lib/cn";

export function TaskListManager() {
  const lists = useEmber((s) => s.taskLists);
  const save = useEmber((s) => s.saveTaskList);
  const remove = useEmber((s) => s.removeTaskList);
  const [name, setName] = useState("");
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState("");
  return (
    <details className="task-tools-disclosure">
      <summary>Manage your lists</summary>
      <div className="mt-4 flex flex-col gap-3">
        <p className="text-sm text-muted">
          Give work, home, and everything between their own space. Removing a list moves its tasks
          to Personal.
        </p>
        {lists.map((list) => (
          <div className="flex items-center gap-2" key={list.id}>
            <span className="min-w-0 flex-1 break-words">{list.name}</span>
            <button
              type="button"
              className="task-icon"
              aria-label={`Rename ${list.name}`}
              onClick={() => {
                setId(list.id);
                setName(list.name);
                setError("");
              }}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              className="task-icon"
              aria-label={`Remove list ${list.name}`}
              onClick={() => {
                remove(list.id);
                if (id === list.id) {
                  setId(null);
                  setName("");
                }
                toast("List removed. Its tasks are in Personal.");
              }}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!save(id, name)) {
              setError("Choose a different name. You can keep up to 50 custom lists.");
              return;
            }
            setId(null);
            setName("");
            setError("");
            toast("List saved.");
          }}
          className="flex flex-col gap-2"
        >
          <label className="task-field">
            <span>{id ? "New list name" : "Custom list name"}</span>
            <input
              maxLength={50}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "list-error" : undefined}
            />
          </label>
          {error && (
            <p id="list-error" role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex items-center gap-3">
            <button type="submit" disabled={!name.trim()} className="task-small-action">
              {id ? "Save list name" : "Create list"}
            </button>
            {id && (
              <button
                type="button"
                className="min-h-11 text-muted"
                onClick={() => {
                  setId(null);
                  setName("");
                }}
              >
                Cancel rename
              </button>
            )}
          </div>
        </form>
      </div>
    </details>
  );
}

export function TaskBulkActions({ selected, clear }: { selected: string[]; clear: () => void }) {
  const bulk = useEmber((s) => s.bulkTasks);
  const lists = useTaskLists();
  const [date, setDate] = useState("");
  const [list, setList] = useState("personal");
  function apply(action: "complete" | "move" | "reschedule", value = "") {
    bulk(selected, action, value);
    clear();
    toast(`${selected.length} tasks updated.`);
  }
  return (
    <section className="task-bulk" aria-label="Selected task actions">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold" role="status">
          {selected.length} selected
        </p>
        <button type="button" className="min-h-11 text-muted" onClick={clear}>
          Clear selection
        </button>
      </div>
      <button type="button" className="task-small-action" onClick={() => apply("complete")}>
        Complete selected
      </button>
      <div className="mt-3 flex flex-col gap-3">
        <label className="task-field">
          <span>Move selected to</span>
          <select
            aria-label="Move selected to"
            value={list}
            onChange={(e) => setList(e.target.value)}
          >
            {lists.map((l) => (
              <option value={l.id} key={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="task-small-action" onClick={() => apply("move", list)}>
          Move selected
        </button>
      </div>
      <div className="mt-3 flex flex-col gap-3">
        <label className="task-field">
          <span>New date for selected tasks</span>
          <input
            type="date"
            min="1900-01-01"
            max="9998-12-31"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={!date}
          className="task-small-action"
          onClick={() => apply("reschedule", date)}
        >
          Reschedule selected
        </button>
      </div>
    </section>
  );
}

export function TaskCalendar({
  tasks,
  today,
  renderTask,
  add,
}: {
  tasks: LifeTask[];
  today: string;
  renderTask: (task: LifeTask) => ReactNode;
  add: (date: string) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, []);
  const [selected, setSelected] = useState(today);
  const [mode, setMode] = useState<"week" | "month">("week");
  const [anchor, setAnchor] = useState(today);
  const days = taskCalendarDates(anchor, mode);
  const scheduled = tasks
    .filter((t) => !t.completedAt && t.due === selected)
    .sort((a, b) => (a.dueTime || "99:99").localeCompare(b.dueTime || "99:99"));
  const counts = new Map<string, number>();
  for (const t of tasks)
    if (!t.completedAt && t.due) counts.set(t.due, (counts.get(t.due) ?? 0) + 1);
  function move(delta: number) {
    const date = parseDay(anchor);
    if (mode === "week") {
      const next = shiftDay(anchor, delta * 7);
      setAnchor(next);
      setSelected(next);
    } else {
      date.setDate(1);
      date.setMonth(date.getMonth() + delta);
      const next = dayKey(date);
      setAnchor(next);
      setSelected(next);
    }
  }
  return (
    <section aria-label="Task calendar" className="task-calendar">
      <div className="flex items-center justify-between gap-2">
        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">
          {parseDay(anchor).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </h2>
        <div className="flex">
          <button
            type="button"
            className="task-icon"
            aria-label="Previous calendar period"
            onClick={() => move(-1)}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            className="task-icon"
            aria-label="Next calendar period"
            onClick={() => move(1)}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
      <div
        className="my-3 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Calendar range"
      >
        {(["week", "month"] as const).map((range) => (
          <button
            key={range}
            type="button"
            className={cn("task-duration", range === mode && "is-active")}
            aria-pressed={range === mode}
            onClick={() => setMode(range)}
          >
            {range === "week" ? "Week" : "Month"}
          </button>
        ))}
        <button
          type="button"
          className="ml-auto min-h-11 text-sm font-semibold text-primary"
          onClick={() => {
            setAnchor(today);
            setSelected(today);
          }}
        >
          Jump to today
        </button>
      </div>
      <div className="task-calendar-grid" aria-label={`${mode} dates`}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="text-center text-xs text-muted" aria-hidden="true">
            {d}
          </span>
        ))}
        {days.map((date) => (
          <button
            key={date}
            type="button"
            aria-label={`${formatDay(date, "long")}, ${counts.get(date) ?? 0} ${(counts.get(date) ?? 0) === 1 ? "task" : "tasks"}`}
            aria-pressed={selected === date}
            aria-current={date === today ? "date" : undefined}
            className={cn(
              "task-calendar-day",
              selected === date && "is-active",
              mode === "month" && date.slice(0, 7) !== anchor.slice(0, 7) && "is-outside",
            )}
            onClick={() => setSelected(date)}
          >
            <span>{Number(date.slice(-2))}</span>
            <span className="text-xs">{counts.get(date) || ""}</span>
          </button>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between gap-3">
        <h3 className="font-semibold">{formatDay(selected)}</h3>
        <button
          type="button"
          className="min-h-11 text-sm font-semibold text-primary"
          onClick={() => add(selected)}
        >
          Plan this day
        </button>
      </div>
      {!scheduled.length && (
        <p className="py-5 text-sm text-muted">
          A little room in your day. Add a task or time block.
        </p>
      )}
      {scheduled.map((task) => (
        <div key={task.id} className="task-agenda-item">
          {task.dueTime && (
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold">
              <CalendarDays className="size-4" />
              {task.dueTime} · {task.durationMin ?? 30} min
            </p>
          )}
          {taskOverlaps(tasks, task) && (
            <p className="mt-1 text-xs text-danger">Overlaps another time block</p>
          )}
          {renderTask(task)}
        </div>
      ))}
    </section>
  );
}

export function FocusHistory() {
  const history = useEmber((s) => s.focusHistory);
  const today = dayKey(new Date());
  const week = history.filter((s) => dayKey(new Date(s.completedAt)) >= shiftDay(today, -6));
  const byTask = new Map<string, { title: string; seconds: number }>();
  for (const session of week) {
    const prev = byTask.get(session.taskId);
    byTask.set(session.taskId, {
      title: session.title,
      seconds: (prev?.seconds ?? 0) + session.seconds,
    });
  }
  return (
    <section aria-label="Focus history" className="task-focus">
      <h2 className="text-xl font-semibold">Time well spent</h2>
      <p className="mt-2 text-sm text-muted">
        {week.length} {week.length === 1 ? "session" : "sessions"} ·{" "}
        {Math.round(week.reduce((sum, s) => sum + s.seconds, 0) / 60)} minutes in the last 7 days
      </p>
      {!history.length && (
        <p className="mt-4 text-sm text-muted">
          Finish your first focus session to start your history.
        </p>
      )}
      {[...byTask.values()]
        .sort((a, b) => b.seconds - a.seconds)
        .slice(0, 5)
        .map((task, index) => (
          <div className="mt-3 flex items-start justify-between gap-3 text-sm" key={index}>
            <span className="min-w-0 break-words">{task.title || "Open focus"}</span>
            <span className="shrink-0 tabular-nums text-muted">
              {Math.round(task.seconds / 60)} min
            </span>
          </div>
        ))}
      {history.length > 0 && (
        <details className="task-tools-disclosure mt-4">
          <summary>Recent sessions</summary>
          <ol className="mt-3 space-y-3">
            {[...history]
              .sort((a, b) => b.completedAt - a.completedAt)
              .slice(0, 20)
              .map((s) => (
                <li key={s.id} className="text-sm">
                  <p className="break-words font-medium">{s.title || "Open focus"}</p>
                  <p className="mt-1 text-xs text-muted">
                    {formatDay(dayKey(new Date(s.completedAt)))} · {Math.round(s.seconds / 60)} min
                  </p>
                </li>
              ))}
          </ol>
        </details>
      )}
    </section>
  );
}
