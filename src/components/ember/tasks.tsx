import { RoutineManager, QuickReschedule } from "./task-shortcuts";
import { Companion } from "./companion";
import { useCompanionMood } from "./use-companion";
import { useTaskLists } from "@/lib/ember/use-task-lists";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  ArrowRight,
  CalendarDays,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Check,
  ChevronDown,
  Flag,
  ListTodo,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Timer,
  Trash2,
} from "./icons";
import { toast } from "sonner";
import { useEmber } from "@/lib/ember/store";
import { dayKey, formatDay, shiftDay, uid } from "@/lib/ember/dates";
import { TASK_REPEATS, type LifeTask, type TaskList, type TaskRepeat } from "@/lib/ember/tasks";
import { cn } from "@/lib/cn";
import { FocusHistory, TaskBulkActions, TaskCalendar, TaskListManager } from "./task-tools";
import { ReminderSettings } from "./task-reminders";
import { Card, PrimaryButton } from "./bits";

type View = "today" | "upcoming" | "all" | "completed";
const VIEWS: [View, string][] = [
  ["today", "Today"],
  ["upcoming", "Upcoming"],
  ["all", "All"],
  ["completed", "Done"],
];

function blankTask(list: TaskList, due: string): LifeTask {
  const id = uid("task");
  return {
    id,
    title: "",
    notes: "",
    list,
    priority: "normal",
    due,
    repeat: "none",
    subtasks: [],
    completedAt: null,
    series: id,
  };
}

function useTaskToday() {
  const [today, setToday] = useState(dayKey);
  useEffect(() => {
    const update = () => setToday(dayKey(new Date()));
    update();
    const id = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", update);
    };
  }, []);
  return today;
}

export function TaskPreview() {
  const tasks = useEmber((s) => s.tasks);
  const plans = useEmber((s) => s.dayPlans);
  const setTab = useEmber((s) => s.setTab);
  const today = useTaskToday();
  const due = tasks.filter((t) => !t.completedAt && t.due && t.due <= today).sort((a, b) => a.due.localeCompare(b.due) || Number(b.priority === "high") - Number(a.priority === "high"));
  const chosen = plans.find((p)=>p.date===today)?.picks.filter((id)=>tasks.some((t)=>t.id===id));
  const preview = chosen?.length ? chosen.flatMap((id)=>{const t=tasks.find((t)=>t.id===id);return t?[t]:[];}) : due.slice(0,2);
  const overdue = due.filter((t) => t.due < today).length;
  const completed = preview.filter((t) => t.completedAt && !t.skipped).length;
  return (
    <Card className="task-preview">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{chosen?.length ? "Your priorities" : "Your next small step."}</h2>
          <p className="mt-1 text-sm text-muted">
            {chosen?.length ? `${preview.filter((t)=>t.completedAt&&!t.skipped).length} of ${preview.length} priorities complete` : due.length
              ? `${due.length} to do today${overdue ? ` · ${overdue} overdue` : ""}`
              : "Make a little space for what matters."}
          </p>
        </div>
        <button
          type="button"
          aria-label="Open tasks"
          className="task-icon task-open-arrow text-primary"
          onClick={() => setTab("tasks")}
        >
          <ArrowRight className="size-5" />
        </button>
      </div>
      {Boolean(chosen?.length) && <div className="priority-progress" aria-label={`${completed} of ${preview.length} priorities complete`}>
        {preview.map((task) => <span key={task.id} className={task.completedAt && !task.skipped ? "is-complete" : ""} />)}
      </div>}
      {preview.map((task) => (
        <TaskRow key={task.id} task={task} today={today} onEdit={() => {
          flushSync(() => setTab("tasks"));
          window.dispatchEvent(new CustomEvent("ember-search-result", { detail: { kind: "Task", id: task.id } }));
        }} />
      ))}
      {!preview.length && (
        <button
          type="button"
          className="mt-3 flex min-h-11 items-center gap-2 font-semibold text-primary"
          onClick={() => window.dispatchEvent(new Event("ember-quick-capture"))}
        >
          <Plus className="size-4" /> {tasks.length ? "Add a task" : "Add your first task"}
        </button>
      )}
    </Card>
  );
}

export function TaskHub() {
  const companionMood = useCompanionMood();
  useEffect(() => {
    const open = () => { window.requestAnimationFrame(() => window.requestAnimationFrame(() => document.getElementById("focus-timer")?.scrollIntoView({ block: "start", behavior: "instant" }))); };
    window.addEventListener("ember-open-focus", open);
    return () => window.removeEventListener("ember-open-focus", open);
  }, []);
  const tasks = useEmber((s) => s.tasks);
  const saveTask = useEmber((s) => s.saveTask);
  const today = useTaskToday();
  const lists = useTaskLists();
  const reorder = useEmber((s) => s.reorderTasks);
  const [calendar, setCalendar] = useState(false);
  const [manual, setManual] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [view, setView] = useState<View>("today");
  const [list, setList] = useState<TaskList | "all">("all");
  const activeList = list === "all" || lists.some((l) => l.id === list) ? list : "all";
  const activeSelection = selected.filter((id) => tasks.some((t) => t.id === id && !t.completedAt));
  const [query, setQuery] = useState("");
  const [quick, setQuick] = useState("");
  const [editing, setEditing] = useState<LifeTask | null>(null);
  const [editorVersion, setEditorVersion] = useState(0);
  useEffect(() => {
    const show = (e: Event) => { const hit=(e as CustomEvent).detail; if(hit?.kind!=="Task")return; const task=useEmber.getState().tasks.find((t)=>t.id===hit.id);if(task){setEditing(task);setEditorVersion((v)=>v+1);} };
    window.addEventListener("ember-search-result",show);return()=>window.removeEventListener("ember-search-result",show);
  },[]);
  useEffect(() => {
    if (!editorVersion) return;
    const frame = requestAnimationFrame(() => {
      const editor = document.querySelector<HTMLElement>('[aria-label="Task details"]');
      editor?.scrollIntoView({ block: "start", behavior: "instant" });
      editor?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [editorVersion]);
  const input = useRef<HTMLInputElement>(null);
  const pending = tasks.filter((t) => !t.completedAt);
  const doneToday = tasks.filter(
    (t) => t.completedAt && !t.skipped && dayKey(new Date(t.completedAt)) === today,
  ).length;
  const visible = tasks
    .filter((task) => {
      if (activeList !== "all" && task.list !== activeList) return false;
      if (
        query &&
        !`${task.title} ${task.notes} ${task.subtasks.map((s) => s.title).join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase())
      )
        return false;
      if (calendar) return !task.completedAt;
      if (view === "completed") return Boolean(task.completedAt);
      if (task.completedAt) return false;
      if (view === "today") return Boolean(task.due && task.due <= today);
      if (view === "upcoming") return task.due > today;
      return true;
    })
    .sort((a, b) =>
      view === "completed"
        ? (b.completedAt ?? 0) - (a.completedAt ?? 0)
        : manual && !calendar
          ? (a.order ?? 0) - (b.order ?? 0)
          : (a.due || "9999").localeCompare(b.due || "9999") ||
            Number(b.priority === "high") - Number(a.priority === "high"),
    );
  const groups = new Map<string, LifeTask[]>();
  for (const task of visible) {
    const key =
      manual && view !== "completed"
        ? "Your order"
        : view === "completed"
          ? "Completed"
          : !task.due
            ? "Anytime"
            : task.due < today
              ? "Overdue"
              : task.due === today
                ? "Today"
                : task.due === shiftDay(today, 1)
                  ? "Tomorrow"
                  : formatDay(task.due);
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }
  function capture() {
    if (!quick.trim()) return;
    saveTask({
      ...blankTask(
        activeList === "all" ? "personal" : activeList,
        view === "upcoming" ? shiftDay(today, 1) : view === "all" ? "" : today,
      ),
      title: quick,
    });
    setQuick("");
    if (view === "completed") setView("today");
    if (calendar) setCalendar(false);
    toast("Task added.");
    input.current?.focus();
  }
  return (
    <div className="life-tasks flex flex-col gap-6 px-4 pt-6 pb-8">
      <header className="clay-tasks-header">
        <div><h1>Tasks</h1>
        <p className="mt-2 text-muted">A lighter head. A clearer day.</p>
        <p className="mt-3 text-sm text-muted" role="status">
          {pending.filter((t) => t.due && t.due <= today).length} due today · {doneToday} completed
          today
        </p></div><div className="clay-task-art"><Companion mood={companionMood} decorative /><span>A little at a time.</span></div>
      </header>
      <form
        className="task-capture"
        onSubmit={(e) => {
          e.preventDefault();
          capture();
        }}
      >
        <input
          ref={input}
          aria-label="Quick task"
          placeholder={
            activeList === "shopping" ? "What do you need to pick up?" : "What’s on your mind?"
          }
          value={quick}
          maxLength={200}
          onChange={(e) => setQuick(e.target.value)}
        />
        <button
          type="submit"
          disabled={!quick.trim()}
          aria-label="Add task"
          className="task-icon text-primary"
        >
          <Plus className="size-6" />
        </button>
      </form>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {view === "upcoming"
            ? "Quick add is due tomorrow"
            : view === "all"
              ? "Quick add has no due date"
              : "Quick add is due today"}
        </p>
        <button
          type="button"
          className="min-h-11 text-sm font-semibold text-primary"
          onClick={() =>
            setEditing(blankTask(activeList === "all" ? "personal" : activeList, today))
          }
        >
          Add with details
        </button>
      </div>
      {editing && (
        <TaskEditor
          key={`${editing.id}:${editorVersion}`}
          task={editing}
          onClose={() => {
            setEditing(null);
            input.current?.focus();
          }}
        />
      )}
      <div className="flex items-center gap-2">
        <div className="task-views min-w-0 flex-1" role="group" aria-label="Task views">
          {VIEWS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={!calendar && view === key}
              onClick={() => {
                setView(key);
                setCalendar(false);
                setSelected([]);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={cn("task-icon shrink-0", calendar && "bg-raised text-primary")}
          aria-label="Calendar view"
          aria-pressed={calendar}
          onClick={() => {
            setCalendar(!calendar);
            setSelected([]);
          }}
        >
          <CalendarDays className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="task-field">
          <span>List</span>
          <select
            aria-label="Filter by list"
            value={activeList}
            onChange={(e) => {
              setList(e.target.value);
              setSelected([]);
            }}
          >
            <option value="all">All lists</option>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className="task-field">
          <span className="flex items-center gap-1">
            <Search className="size-3" />
            Search
          </span>
          <input
            type="search"
            placeholder="Find a task"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected([]);
            }}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="min-h-11 text-sm font-semibold text-primary"
          disabled={view === "completed" && !calendar}
          aria-pressed={selecting}
          onClick={() => {
            setSelecting(!selecting);
            setSelected([]);
          }}
        >
          {selecting ? "Finish selecting" : "Select tasks"}
        </button>
        {selecting && (
          <button
            type="button"
            className="min-h-11 text-sm text-muted"
            onClick={() => setSelected(visible.filter((t) => !t.completedAt).map((t) => t.id))}
          >
            Select all shown
          </button>
        )}
        {!calendar && view !== "completed" && (
          <button
            type="button"
            className="min-h-11 text-sm text-muted"
            aria-pressed={manual}
            onClick={() => setManual(!manual)}
          >
            {manual ? "Manual order" : "Order by schedule"}
          </button>
        )}
      </div>
      {manual && !calendar && view !== "completed" && (
        <p className="text-xs text-muted">
          Drag a task to reorder, or tap Move for button controls.
        </p>
      )}
      {activeSelection.length > 0 && (
        <TaskBulkActions
          selected={selected.filter((id) => tasks.some((t) => t.id === id && !t.completedAt))}
          clear={() => {
            setSelected([]);
            setSelecting(false);
          }}
        />
      )}
      {calendar ? (
        <TaskCalendar
          tasks={visible}
          today={today}
          renderTask={(task) => (
            <TaskRow
              task={task}
              today={today}
              onEdit={() => setEditing(task)}
              selected={selected.includes(task.id)}
              onSelect={
                selecting
                  ? () =>
                      setSelected(
                        selected.includes(task.id)
                          ? selected.filter((id) => id !== task.id)
                          : [...selected, task.id],
                      )
                  : undefined
              }
            />
          )}
          add={(date) =>
            setEditing(blankTask(activeList === "all" ? "personal" : activeList, date))
          }
        />
      ) : (
        <section aria-label="Task list" className="task-list">
          {visible.length === 0 ? (
            <div className="py-8 text-center">
              <ListTodo className="mx-auto mb-3 size-8 text-primary" />
              <h2 className="text-lg font-semibold">
                {query
                  ? "No matching tasks"
                  : view === "completed"
                    ? "Small wins go here"
                    : view === "today"
                      ? "Room to breathe"
                      : "A little planning goes a long way"}
              </h2>
              <p className="mt-2 text-sm text-muted">
                {query
                  ? "Try another search or list."
                  : view === "today"
                    ? "Nothing due today. Capture a task above or check All for unscheduled tasks."
                    : view === "completed"
                      ? "Complete a task to see it here."
                      : "Add your next task above, then make it yours."}
              </p>
            </div>
          ) : (
            [...groups].map(([label, rows]) => (
              <section key={label} className="mb-5">
                <h2
                  className={cn(
                    "mb-1 text-sm font-semibold",
                    label === "Overdue" ? "text-danger" : "text-muted",
                  )}
                >
                  {label} <span className="font-normal">{rows.length}</span>
                </h2>
                {rows.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    onEdit={() => setEditing(task)}
                    selected={selected.includes(task.id)}
                    onSelect={
                      selecting && !task.completedAt
                        ? () =>
                            setSelected(
                              selected.includes(task.id)
                                ? selected.filter((id) => id !== task.id)
                                : [...selected, task.id],
                            )
                        : undefined
                    }
                    manual={manual && !task.completedAt}
                    move={(direction) => {
                      const index = visible.findIndex((t) => t.id === task.id);
                      const target = visible[index + direction];
                      if (target) {
                        if (direction < 0) reorder(task.id, target.id);
                        else reorder(target.id, task.id);
                      }
                    }}
                  />
                ))}
              </section>
            ))
          )}
        </section>
      )}
      <section className="task-organize" aria-label="Lists and routines">
        <h2>Make it your own</h2>
        <p>Keep your lists and little routines close.</p>
        <TaskListManager />
        <RoutineManager />
      </section>
      <ReminderSettings />
      <FocusTimer tasks={pending} />
      <FocusHistory />
    </div>
  );
}

function TaskRow({
  task,
  today,
  onEdit,
  selected = false,
  onSelect,
  manual = false,
  move,
}: {
  task: LifeTask;
  today: string;
  onEdit: () => void;
  selected?: boolean;
  onSelect?: () => void;
  manual?: boolean;
  move?: (direction: number) => void;
}) {
  const lists = useTaskLists();
  const reorder = useEmber((s) => s.reorderTasks);
  const [ordering, setOrdering] = useState(false);
  const toggleTask = useEmber((s) => s.toggleTask);
  const saveTask = useEmber((s) => s.saveTask);
  const [expanded, setExpanded] = useState(false);
  const done = task.subtasks.filter((s) => s.done).length;
  return (
    <article
      className={cn("task-row", task.completedAt && "task-row-done")}
      draggable={manual}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/lalife-task", task.id);
      }}
      onDragOver={(e) => {
        if (manual && e.dataTransfer.types.includes("text/lalife-task")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!manual) return;
        e.preventDefault();
        const from = e.dataTransfer.getData("text/lalife-task");
        if (from) reorder(from, task.id);
      }}
    >
      {manual && (
        <button
          type="button"
          className="task-reorder-toggle"
          aria-label={`Reorder ${task.title}`}
          aria-expanded={ordering}
          onClick={() => setOrdering(!ordering)}
        >
          <GripVertical className="size-4" />
          Move
        </button>
      )}
      {ordering && manual && (
        <div className="mb-2 flex gap-2">
          <button type="button" className="task-small-action" onClick={() => move?.(-1)}>
            <ArrowUp className="size-4" />
            Move up
          </button>
          <button type="button" className="task-small-action" onClick={() => move?.(1)}>
            <ArrowDown className="size-4" />
            Move down
          </button>
        </div>
      )}
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="task-icon shrink-0"
          role={onSelect ? "checkbox" : undefined}
          aria-checked={onSelect ? selected : undefined}
          aria-label={`${onSelect ? "Select" : task.completedAt ? "Reopen" : "Complete"} ${task.title}`}
          aria-pressed={onSelect ? undefined : Boolean(task.completedAt)}
          onClick={() => {
            if (onSelect) {
              onSelect();
              return;
            }
            toggleTask(task.id);
            if (!task.completedAt)
              toast(
                task.repeat === "none"
                  ? "One less thing on your mind."
                  : "Done. The next occurrence is scheduled.",
              );
          }}
        >
          <span className={cn("task-check", (onSelect ? selected : task.completedAt) && "is-done")}>
            {(onSelect ? selected : task.completedAt) && <Check className="size-4" />}
          </span>
        </button>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${task.title}`}
          className="min-w-0 flex-1 py-2 text-left"
        >
          <span
            className={cn(
              "block break-words font-medium",
              task.completedAt && "text-muted line-through",
            )}
          >
            {task.title}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span>{lists.find((l) => l.id === task.list)?.name ?? "Personal"}</span>
            {task.dueTime && (
              <span>
                {task.dueTime} · {task.durationMin ?? 30} min
              </span>
            )}
            {manual && task.due && task.due >= today && <span>{formatDay(task.due, "tiny")}</span>}
            {task.skipped && <span>Skipped</span>}
            {task.recurrenceBase && <span>Edited occurrence</span>}
            {task.priority === "high" && (
              <span className="flex items-center gap-1 text-primary">
                <Flag className="size-3" />
                High
              </span>
            )}
            {task.repeat !== "none" && <span>{TASK_REPEATS[task.repeat]}</span>}
            {task.due && task.due < today && !task.completedAt && (
              <span className="text-danger">{formatDay(task.due, "tiny")}</span>
            )}
            {task.subtasks.length > 0 && (
              <span>
                {done}/{task.subtasks.length} steps
              </span>
            )}
          </span>
        </button>
        {task.subtasks.length > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={`Show steps for ${task.title}`}
            className="task-icon shrink-0"
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronDown className={cn("size-4", expanded && "rotate-180")} />
          </button>
        )}
      </div>
      {!onSelect && <QuickReschedule task={task} today={today} />}
      {expanded && (
        <div className="ml-12 pb-3">
          {task.subtasks.map((step) => (
            <label key={step.id} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={step.done}
                onChange={() =>
                  saveTask({
                    ...task,
                    subtasks: task.subtasks.map((s) =>
                      s.id === step.id ? { ...s, done: !s.done } : s,
                    ),
                  })
                }
              />
              <span className={cn("break-words", step.done && "text-muted line-through")}>
                {step.title}
              </span>
            </label>
          ))}
        </div>
      )}
    </article>
  );
}

function TaskEditor({ task, onClose }: { task: LifeTask; onClose: () => void }) {
  const [draft, setDraft] = useState(task);
  const lists = useTaskLists();
  const skipTask = useEmber((s) => s.skipTask);
  const [scope, setScope] = useState<"single" | "series">("single");
  const [step, setStep] = useState("");
  const saveTask = useEmber((s) => s.saveTask);
  const removeTask = useEmber((s) => s.removeTask);
  const restoreTask = useEmber((s) => s.restoreTask);
  const exists = useEmber((s) => s.tasks.some((t) => t.id === task.id));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="task-editor" aria-label="Task details">
      <h2 ref={heading} tabIndex={-1} className="mb-4 text-xl font-semibold">
        {exists ? "Make it yours" : "A new task"}
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.title.trim()) return;
          saveTask(
            {
              ...draft,
              subtasks: step.trim()
                ? [...draft.subtasks, { id: uid("step"), title: step.trim(), done: false }]
                : draft.subtasks,
            },
            scope,
          );
          toast("Task saved.");
          onClose();
        }}
        className="flex flex-col gap-4"
      >
        <label className="task-field">
          <span>Task name</span>
          <input
            required
            maxLength={200}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="task-field">
            <span>Due date</span>
            <input
              type="date"
              min="1900-01-01"
              max="9998-12-31"
              value={draft.due}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  due: e.target.value,
                  repeat: e.target.value ? draft.repeat : "none",
                })
              }
            />
          </label>
          <label className="task-field">
            <span>Priority</span>
            <select
              aria-label="Priority"
              value={draft.priority}
              onChange={(e) =>
                setDraft({ ...draft, priority: e.target.value as LifeTask["priority"] })
              }
            >
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="task-field">
            <span>List</span>
            <select
              aria-label="List"
              value={draft.list}
              onChange={(e) => setDraft({ ...draft, list: e.target.value as TaskList })}
            >
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label className="task-field">
            <span>Repeat</span>
            <select
              aria-label="Repeat"
              disabled={!draft.due}
              value={draft.repeat}
              onChange={(e) => setDraft({ ...draft, repeat: e.target.value as TaskRepeat })}
            >
              {Object.entries(TASK_REPEATS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!draft.due && (
          <p className="text-xs text-muted">
            Add a due date to repeat this task. Unscheduled tasks live in All.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="task-field">
            <span>Start time</span>
            <input
              type="time"
              disabled={!draft.due}
              value={draft.dueTime ?? ""}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  dueTime: e.target.value,
                  reminderMin: e.target.value ? draft.reminderMin : null,
                })
              }
            />
          </label>
          <label className="task-field">
            <span>Time block length</span>
            <select
              aria-label="Time block length"
              value={draft.durationMin ?? 30}
              onChange={(e) => setDraft({ ...draft, durationMin: Number(e.target.value) })}
            >
              {Array.from(
                new Set([5, 15, 25, 30, 45, 60, 90, 120, 180, 240, draft.durationMin ?? 30]),
              )
                .sort((a, b) => a - b)
                .map((min) => (
                  <option key={min} value={min}>
                    {min} min
                  </option>
                ))}
            </select>
          </label>
        </div>
        <label className="task-field">
          <span>Reminder</span>
          <select
            aria-label="Reminder"
            disabled={!draft.due || !draft.dueTime}
            value={draft.reminderMin == null ? "off" : draft.reminderMin}
            onChange={(e) =>
              setDraft({
                ...draft,
                reminderMin: e.target.value === "off" ? null : Number(e.target.value),
              })
            }
          >
            <option value="off">No reminder</option>
            <option value="0">At start time</option>
            <option value="5">5 minutes before</option>
            <option value="15">15 minutes before</option>
            <option value="60">1 hour before</option>
          </select>
        </label>
        {exists && (task.recurrenceBase ?? task).repeat !== "none" && !task.completedAt && (
          <label className="task-field">
            <span>Apply changes to</span>
            <select
              aria-label="Apply changes to"
              value={scope}
              onChange={(e) => setScope(e.target.value as "single" | "series")}
            >
              <option value="single">This occurrence only</option>
              <option value="series">This and future occurrences</option>
            </select>
          </label>
        )}
        {exists && (task.recurrenceBase ?? task).repeat !== "none" && !task.completedAt && (
          <button
            type="button"
            className="task-small-action"
            onClick={() => {
              skipTask(task.id);
              onClose();
              toast("Occurrence skipped. The next one is scheduled.");
            }}
          >
            Skip this occurrence
          </button>
        )}
        <label className="task-field">
          <span>Notes</span>
          <textarea
            rows={3}
            maxLength={3000}
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          />
        </label>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Break it into steps</legend>
          {draft.subtasks.map((s) => (
            <div key={s.id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 break-words">{s.title}</span>
              <button
                type="button"
                className="task-icon"
                aria-label={`Remove step ${s.title}`}
                onClick={() =>
                  setDraft({ ...draft, subtasks: draft.subtasks.filter((x) => x.id !== s.id) })
                }
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <input
              className="task-input min-w-0 flex-1"
              aria-label="New step"
              disabled={draft.subtasks.length >= 50}
              placeholder="Add a small step"
              maxLength={200}
              value={step}
              onChange={(e) => setStep(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (step.trim() && draft.subtasks.length < 50) {
                    setDraft({
                      ...draft,
                      subtasks: [
                        ...draft.subtasks,
                        { id: uid("step"), title: step.trim(), done: false },
                      ],
                    });
                    setStep("");
                  }
                }
              }}
            />
            <button
              type="button"
              className="task-icon"
              disabled={!step.trim() || draft.subtasks.length >= 50}
              aria-label="Add step"
              onClick={() => {
                setDraft({
                  ...draft,
                  subtasks: [
                    ...draft.subtasks,
                    { id: uid("step"), title: step.trim(), done: false },
                  ],
                });
                setStep("");
              }}
            >
              <Plus className="size-4" />
            </button>
          </div>
        </fieldset>
        <PrimaryButton type="submit" disabled={!draft.title.trim()}>
          Save task
        </PrimaryButton>
        <div className="flex items-center justify-between">
          <button type="button" className="min-h-11 px-3 text-muted" onClick={onClose}>
            Cancel
          </button>
          {exists && (
            <button
              type="button"
              className="min-h-11 px-3 text-danger"
              onClick={() => {
                removeTask(task.id);
                onClose();
                toast("Task deleted.", {
                  action: { label: "Undo", onClick: () => restoreTask(task) },
                });
              }}
            >
              Delete task
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

type Focus = {
  remaining: number;
  endsAt: number | null;
  taskId: string;
  minutes: number;
  sessionId?: string;
  title?: string;
};
const EMPTY_FOCUS: Focus = { remaining: 1500, endsAt: null, taskId: "", minutes: 25 };
function FocusTimer({ tasks }: { tasks: LifeTask[] }) {
  const [focus, setFocus] = useState<Focus>(EMPTY_FOCUS);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("lalife-focus-v1") || "null");
      if (
        raw &&
        [15, 25, 50].includes(raw.minutes) &&
        typeof raw.remaining === "number" &&
        raw.remaining >= 0 &&
        raw.remaining <= 3000 &&
        (raw.endsAt === null ||
          (Number.isFinite(raw.endsAt) && raw.endsAt <= Date.now() + 3000000)) &&
        typeof raw.taskId === "string"
      )
        setFocus(raw);
    } catch {
      /* A damaged timer never blocks tasks. */
    }
    setNow(Date.now());
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem("lalife-focus-v1", JSON.stringify(focus));
        window.dispatchEvent(new Event("ember-focus-change"));
      } catch {
        /* Timer remains usable for this session. */
      }
    }
  }, [focus, ready]);
  useEffect(() => {
    if (!focus.endsAt) return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (focus.endsAt && current >= focus.endsAt) {
        setFocus((s) => ({ ...s, endsAt: null, remaining: 0 }));
        const state = useEmber.getState();
        state.addFocusSession({
          id: focus.sessionId || `focus-${focus.endsAt}`,
          taskId: focus.taskId,
          title:
            focus.title || state.tasks.find((t) => t.id === focus.taskId)?.title || "Open focus",
          seconds: focus.minutes * 60,
          completedAt: focus.endsAt,
        });
        toast.success("Focus complete. Time for a breather.");
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => clearInterval(id);
  }, [focus.endsAt, focus.sessionId, focus.minutes, focus.taskId, focus.title]);
  const seconds = focus.endsAt
    ? Math.max(0, Math.ceil((focus.endsAt - now) / 1000))
    : focus.remaining;
  return (
    <section id="focus-timer" className="task-focus" aria-label="Focus timer">
      <div className="focus-companion"><Companion mood={focus.endsAt ? "focus" : focus.remaining === 0 ? "celebrate" : "sleep"} decorative /></div>
      <div className="flex items-center gap-2">
        <Timer className="size-5 text-primary" />
        <h2 className="text-xl font-semibold">One thing at a time</h2>
      </div>
      <p className="mt-2 text-sm text-muted">Pick a task. Give it a little uninterrupted time.</p>
      <label className="task-field mt-4">
        <span>Focus on</span>
        <select
          disabled={Boolean(focus.endsAt) || Boolean(focus.sessionId && focus.remaining > 0)}
          aria-label="Focus on"
          value={focus.taskId}
          onChange={(e) => setFocus({ ...focus, taskId: e.target.value })}
        >
          <option value="">An open focus session</option>
          {focus.taskId && !tasks.some((t) => t.id === focus.taskId) && (
            <option value={focus.taskId}>Previous task</option>
          )}
          {tasks.map((t) => (
            <option value={t.id} key={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <p
        className="my-5 text-center font-display text-5xl font-semibold tabular-nums"
        role="timer"
        aria-label="Time remaining"
      >
        {Math.floor(seconds / 60)
          .toString()
          .padStart(2, "0")}
        :{(seconds % 60).toString().padStart(2, "0")}
      </p>
      <div className="mb-4 flex justify-center gap-2" role="group" aria-label="Focus duration">
        {[15, 25, 50].map((minutes) => (
          <button
            type="button"
            disabled={Boolean(focus.endsAt)}
            key={minutes}
            aria-pressed={focus.minutes === minutes}
            className={cn("task-duration", focus.minutes === minutes && "is-active")}
            onClick={() =>
              setFocus({
                ...focus,
                minutes,
                remaining: minutes * 60,
                sessionId: undefined,
                title: undefined,
              })
            }
          >
            {minutes} min
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!ready}
          className="glass-cta flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full font-semibold"
          onClick={() => {
            const current = Date.now();
            setNow(current);
            setFocus((s) =>
              s.endsAt
                ? {
                    ...s,
                    endsAt: null,
                    remaining: Math.max(0, Math.ceil((s.endsAt - current) / 1000)),
                  }
                : {
                    ...s,
                    endsAt: current + (s.remaining || s.minutes * 60) * 1000,
                    sessionId: s.remaining > 0 && s.sessionId ? s.sessionId : uid("focus"),
                    title:
                      s.remaining > 0 && s.title
                        ? s.title
                        : useEmber.getState().tasks.find((t) => t.id === s.taskId)?.title ||
                          "Open focus",
                  },
            );
          }}
        >
          {focus.endsAt ? <Pause className="size-4" /> : <Play className="size-4" />}
          {focus.endsAt ? "Pause" : seconds === 0 ? "Start again" : "Start focus"}
        </button>
        <button
          type="button"
          aria-label="Reset focus timer"
          className="task-icon"
          onClick={() =>
            setFocus({
              ...focus,
              endsAt: null,
              remaining: focus.minutes * 60,
              sessionId: undefined,
              title: undefined,
            })
          }
        >
          <RotateCcw className="size-5" />
        </button>
      </div>
      <p className="mt-3 text-xs text-muted" role="status">
        {seconds === 0
          ? "Session complete. Take a break when you’re ready."
          : focus.endsAt
            ? "Your timer keeps time if you switch tabs. Return here for the completion message."
            : "Saved on this browser, including when you reload."}
      </p>
    </section>
  );
}
