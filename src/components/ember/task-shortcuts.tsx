import { useEffect, useState } from "react";
import { CalendarDays, Plus, Repeat2, Trash2, Pencil } from "./icons";
import { toast } from "sonner";
import { useEmber } from "@/lib/ember/store";
import { useTaskLists } from "@/lib/ember/use-task-lists";
import { dayKey, shiftDay, uid } from "@/lib/ember/dates";
import { validTaskDate, type LifeTask } from "@/lib/ember/tasks";
import type { TaskRoutine } from "@/lib/ember/routines";
import { Sheet, PrimaryButton } from "./bits";

const STARTERS = [
  {
    name: "Morning reset",
    steps: ["Drink a glass of water", "Choose one thing that matters", "Take a short stretch"],
  },
  {
    name: "Evening wind-down",
    steps: ["Tidy one small space", "Write down tomorrow’s first task", "Put your phone away"],
  },
  {
    name: "Weekly reset",
    steps: ["Review the week ahead", "Make a shopping list", "Plan a little time for yourself"],
  },
];

export function RoutineManager() {
  const routines = useEmber((s) => s.routines);
  const tasks = useEmber((s) => s.tasks);
  const [name, setName] = useState("");
  const [steps, setSteps] = useState("");
  const [id, setId] = useState<string | null>(null);
  const [date, setDate] = useState(dayKey);
  const [error, setError] = useState("");
  useEffect(() => {
    const show = (e: Event) => {
      const hit = (e as CustomEvent).detail;
      if(hit?.kind !== "Routine") return;
      const routine = useEmber.getState().routines.find((r)=>r.id===hit.id);
      if(!routine) return;
      setId(routine.id);setName(routine.name);setSteps(routine.steps.join("\n"));setError("");
      const details = document.querySelector<HTMLDetailsElement>(".routine-manager");
      if(details){details.open=true;details.querySelector("form")?.scrollIntoView({block:"start"});}
    };
    window.addEventListener("ember-search-result",show);return()=>window.removeEventListener("ember-search-result",show);
  }, []);
  const edit = (routine: Omit<TaskRoutine, "id"> & { id?: string }) => {
    setName(routine.name);
    setSteps(routine.steps.join("\n"));
    setId(routine.id ?? null);
    setError("");
  };
  const reset = () => {
    setName("");
    setSteps("");
    setId(null);
    setError("");
  };
  return (
    <details className="task-tools-disclosure routine-manager">
      <summary>
        <Repeat2 size={16} />
        Your routines <span>{routines.length}</span>
      </summary>
      <div className="mt-4 flex flex-col gap-4">
        <p className="text-sm text-muted">
          Save a few small steps. Add them to any day when you need a reset.
        </p>
        <label className="task-field">
          <span>Routine date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {routines.map((routine) => {
          const added = tasks.some((t) => t.routineId === routine.id && t.due === date);
          return (
            <div className="routine-saved" key={routine.id}>
              <div>
                <h3>{routine.name}</h3>
                <p>{routine.steps.length} small steps</p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="task-icon"
                  aria-label={`Edit routine ${routine.name}`}
                  onClick={() => edit(routine)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  className="task-icon"
                  aria-label={`Delete routine ${routine.name}`}
                  onClick={() => {
                    useEmber.getState().removeRoutine(routine.id);
                    if (id === routine.id) reset();
                    toast("Routine removed. Existing tasks are kept.", {
                      action: {
                        label: "Undo",
                        onClick: () => {
                          useEmber.getState().saveRoutine(routine);
                        },
                      },
                    });
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <ul>
                {routine.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
              <button
                type="button"
                className="task-small-action"
                disabled={added || !validTaskDate(date)}
                onClick={() => {
                  const count = useEmber.getState().launchRoutine(routine.id, date);
                  if (count) toast(`${count} tasks added to ${date}.`);
                }}
              >
                {added ? "Added to this day" : "Add routine to this day"}
              </button>
            </div>
          );
        })}
        <div className="routine-starters">
          <p className="text-sm text-muted">Start with a little inspiration</p>
          <div className="flex flex-wrap gap-2">
            {STARTERS.map((r) => (
              <button
                className="task-small-action"
                type="button"
                key={r.name}
                onClick={() => edit(r)}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const rows = steps
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean);
            if (!name.trim() || !rows.length || rows.length > 20) {
              setError("Add a name and between 1 and 20 steps, one per line.");
              return;
            }
            if (!useEmber.getState().saveRoutine({ id: id ?? uid("routine"), name, steps: rows })) {
              setError("You can save up to 30 routines.");
              return;
            }
            reset();
            toast("Routine saved.");
          }}
        >
          <label className="task-field">
            <span>Routine name</span>
            <input
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My little reset"
            />
          </label>
          <label className="task-field">
            <span>Steps, one per line</span>
            <textarea
              required
              rows={4}
              maxLength={4020}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              placeholder={"Take a breath\nChoose one small task"}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <button className="task-small-action" type="submit">
              {id ? "Save routine changes" : "Save routine"}
            </button>
            {id && (
              <button type="button" className="task-small-action" onClick={reset}>
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>
    </details>
  );
}

export function QuickCapture() {
  const resting = useEmber((s) => Boolean(s.rest));
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(dayKey);
  const [list, setList] = useState("personal");
  const lists = useTaskLists();
  const show = () => {
    setDate(dayKey(new Date()));
    setOpen(true);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector('[role="dialog"]')
      ) {
        e.preventDefault();
        setDate(dayKey(new Date()));
        setOpen(true);
      }
    };
    const capture = () => { setDate(dayKey(new Date())); setOpen(true); };
    window.addEventListener("ember-quick-capture", capture);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("ember-quick-capture", capture); };
  }, []);
  return (
    <>
      <button
        type="button"
        className={`quick-capture-trigger press${resting ? " above-rest" : ""}`}
        aria-label="Quick capture a task"
        aria-keyshortcuts="Control+k Meta+k"
        onClick={show}
      >
        <Plus size={17} />
        <span>New task</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Make a little space">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || (date && !validTaskDate(date))) return;
            const id = uid("task");
            useEmber
              .getState()
              .saveTask({
                id,
                series: id,
                title,
                notes: "",
                list,
                priority: "normal",
                due: date,
                repeat: "none",
                subtasks: [],
                completedAt: null,
              });
            setTitle("");
            setOpen(false);
            toast("Task saved.", {
              action: { label: "View tasks", onClick: () => useEmber.getState().setTab("tasks") },
            });
          }}
        >
          <p className="text-sm text-muted">Capture it now. Come back when you have room.</p>
          <label className="task-field">
            <span>Task</span>
            <input
              autoFocus
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What’s on your mind?"
            />
          </label>
          <label className="task-field">
            <span>When</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button
            type="button"
            className="task-small-action self-start"
            onClick={() => setDate("")}
          >
            Leave unscheduled
          </button>
          <label className="task-field">
            <span>List</span>
            <select value={list} onChange={(e) => setList(e.target.value)}>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <PrimaryButton type="submit" disabled={!title.trim()}>
            Save task
          </PrimaryButton>
        </form>
      </Sheet>
    </>
  );
}

export function QuickReschedule({ task, today }: { task: LifeTask; today: string }) {
  const [open, setOpen] = useState(false);
  if (task.completedAt) return null;
  const move = (date: string) => {
    useEmber.getState().saveTask({ ...task, due: date, reminderSentFor: "" }, "single");
    setOpen(false);
    toast(date ? `Moved to ${date}.` : "Left unscheduled.");
  };
  return (
    <div className="quick-reschedule">
      <button
        type="button"
        className="task-small-action"
        aria-expanded={open}
        aria-label={`Reschedule ${task.title}`}
        onClick={() => setOpen(!open)}
      >
        <CalendarDays size={14} />
        Reschedule
      </button>
      {open && (
        <div className="reschedule-options">
          <p className="text-xs text-muted">
            {task.repeat !== "none" || task.recurrenceBase
              ? "Moves this occurrence only. Future repeats stay as planned."
              : "Give it a little room."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="task-small-action" onClick={() => move(today)}>
              Today
            </button>
            <button
              type="button"
              className="task-small-action"
              onClick={() => move(shiftDay(today, 1))}
            >
              Tomorrow
            </button>
            {task.repeat === "none" && !task.recurrenceBase && (
              <button type="button" className="task-small-action" onClick={() => move("")}>
                Anytime
              </button>
            )}
          </div>
          <label className="task-field">
            <span>Choose another day for {task.title}</span>
            <input
              type="date"
              defaultValue={task.due}
              onChange={(e) => {
                if (validTaskDate(e.target.value)) move(e.target.value);
              }}
            />
          </label>
        </div>
      )}
    </div>
  );
}
