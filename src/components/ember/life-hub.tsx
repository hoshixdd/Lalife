import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { dayKey, shiftDay, formatDay } from "@/lib/ember/dates";
import { useEmber } from "@/lib/ember/store";
import {
  planTasks,
  suggestPriorities,
  findPlanSpace,
  weeklyRecap,
  companionProgress,
  ROOM_LEVELS,
  type TimeSlot,
} from "@/lib/ember/life-hub";
import { taskOverlaps, validTaskDate } from "@/lib/ember/tasks";
import { CalendarDays, Activity, Sparkles, BookOpen, Sun, Check, Plus } from "./icons";
import { Companion, type CompanionMood } from "./companion";
import { useCompanionMood } from "./use-companion";
import { Sheet, PrimaryButton } from "./bits";

export function CompanionGreeting({
  mood,
  className = "",
}: {
  mood: CompanionMood;
  className?: string;
}) {
  const name = useEmber((s) => s.companionName) || "Your Samoyed";
  const [greet, setGreet] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      className={`companion-greeting ${greet ? "is-greeting" : ""} ${className}`}
      aria-label={`Say hello to ${name}`}
      onClick={() => {
        setGreet(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setGreet(false), 900);
        toast(`${name} is glad you’re here. One little step is enough.`);
      }}
    >
      <Companion mood={greet ? "wave" : mood} />
      <span className="companion-tap-note">{greet ? "Hello, you." : "Say hello"}</span>
    </button>
  );
}

export function DailyHub() {
  const [panel, setPanel] = useState<"plan" | "recap" | "corner" | null>(null);
  return (
    <>
      <nav className="daily-hub-actions" aria-label="Your daily space">
        <button type="button" aria-label="Plan my day" onClick={() => setPanel("plan")}>
          <CalendarDays size={20} />
          <span>Plan my day<small>Choose your three</small></span>
        </button>
        <button type="button" aria-label="Weekly recap" onClick={() => setPanel("recap")}>
          <Activity size={20} />
          <span>Weekly recap<small>See the small wins</small></span>
        </button>
        <button type="button" aria-label="Our little corner" onClick={() => setPanel("corner")}>
          <Sparkles size={20} />
          <span>Our little corner<small>A space to grow</small></span>
        </button>
      </nav>
      <Sheet
        open={panel !== null}
        onClose={() => setPanel(null)}
        title={
          panel === "plan"
            ? "A little plan for today"
            : panel === "recap"
              ? "Your week, gently"
              : "Our little corner"
        }
      >
        {panel === "plan" && <DayPlanner onDone={() => setPanel(null)} />}
        {panel === "recap" && <WeeklyRecap />}
        {panel === "corner" && <CompanionCorner />}
      </Sheet>
    </>
  );
}

function DayPlanner({ onDone }: { onDone: () => void }) {
  const state = useEmber();
  const today = dayKey(new Date());
  const [date, setDate] = useState(today);
  const [picks, setPicks] = useState<string[]>(
    () =>
      state.dayPlans
        .find((p) => p.date === today)
        ?.picks.filter((id) => state.tasks.some((t) => t.id === id)) ?? [],
  );
  const [slots, setSlots] = useState<Record<string, TimeSlot>>(() =>
    Object.fromEntries(
      state.tasks.map((t) => [t.id, { time: t.dueTime || "", minutes: t.durationMin || 30 }]),
    ),
  );
  const [error, setError] = useState("");
  const [fitError, setFitError] = useState("");
  const [message, setMessage] = useState("");
  const [planningWindow, setWindow] = useState({ start: "09:00", end: "18:00", gap: 10 });
  const [undo, setUndo] = useState<{ picks: string[]; slots: Record<string, TimeSlot> } | null>(
    null,
  );
  const [query, setQuery] = useState("");
  const clearFeedback = () => {
    setError("");
    setFitError("");
    setMessage("");
    setUndo(null);
  };
  const pending = state.tasks
    .filter(
      (t) =>
        !t.completedAt ||
        (t.due === date &&
          Boolean(state.dayPlans.find((p) => p.date === date)?.picks.includes(t.id))),
    )
    .sort(
      (a, b) =>
        (a.due || "9999").localeCompare(b.due || "9999") ||
        Number(b.priority === "high") - Number(a.priority === "high"),
    );
  const overdue = pending.filter((t) => !t.completedAt && t.due && t.due < today);
  const draft = planTasks(state.tasks, date, picks, slots);
  const overlap = draft.tasks?.some((t) => picks.includes(t.id) && taskOverlaps(draft.tasks!, t));
  const visible = pending
    .filter(
      (t) =>
        picks.includes(t.id) ||
        `${t.title} ${t.notes}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    )
    .sort((a, b) => Number(picks.includes(b.id)) - Number(picks.includes(a.id)));
  const timeline =
    draft.tasks
      ?.filter((t) => picks.includes(t.id) && t.dueTime)
      .sort((a, b) => a.dueTime!.localeCompare(b.dueTime!)) ?? [];
  return (
    <form
      className="hub-form"
      onSubmit={(e) => {
        e.preventDefault();
        const message = state.saveDayPlan(date, picks, slots);
        if (message) {
          setError(message);
          return;
        }
        toast("Your plan is saved. One small step at a time.");
        onDone();
      }}
    >
      <p className="text-sm text-muted">
        Pick up to three priorities. Add a time if it helps; leave room to breathe.
      </p>
      <label className="task-field">
        <span>Plan date</span>
        <input
          required
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setPicks(
              state.dayPlans
                .find((p) => p.date === e.target.value)
                ?.picks.filter((id) =>
                  state.tasks.some(
                    (t) => t.id === id && (!t.completedAt || t.due === e.target.value),
                  ),
                ) ?? [],
            );
            clearFeedback();
          }}
        />
      </label>
      {overdue.length > 0 && (
        <div className="hub-notice">
          <p>
            {overdue.length} unfinished {overdue.length === 1 ? "task is" : "tasks are"} waiting
            from earlier days.
          </p>
          <button
            type="button"
            className="task-small-action"
            onClick={() => {
              state.bulkTasks(
                overdue.map((t) => t.id),
                "reschedule",
                today,
              );
              toast("Unfinished tasks moved to today. Future repeats are kept.");
            }}
          >
            Bring unfinished tasks to today
          </button>
        </div>
      )}
      {pending.length > 0 && (
        <section className="planner-help" aria-label="Planning help">
          <div className="planner-help-heading">
            <div>
              <h3>A little help choosing</h3>
              <p>Earlier due dates first, then high-priority anytime tasks. Your choices stay.</p>
            </div>
            <Sparkles size={24} aria-hidden="true" />
          </div>
          <button
            type="button"
            className="task-small-action"
            disabled={picks.length >= 3 || !validTaskDate(date)}
            onClick={() => {
              const next = suggestPriorities(state.tasks, date, picks);
              const added = next.length - picks.length;
              setError("");
              if (added > 0) {
                setUndo({ picks: [...picks], slots: { ...slots } });
                setPicks(next);
              }
              setMessage(
                added > 0
                  ? `${added} ${added === 1 ? "priority suggested" : "priorities suggested"}. Review your choices before saving.`
                  : "No more tasks are due by this date. You can choose a future task yourself below.",
              );
            }}
          >
            <Sparkles size={16} />
            Suggest priorities
          </button>
          <p className="planner-selection" role="status">
            {picks.length} of 3 priorities chosen
          </p>
          <details className="planner-fit">
            <summary>Find space in my day</summary>
            <p>
              Only blank times are filled. Existing time blocks, including completed tasks, stay in
              place.
            </p>
            <div className="planner-window">
              <label className="task-field">
                <span>Start planning at</span>
                <input
                  type="time"
                  value={planningWindow.start}
                  onChange={(e) => {
                    setWindow({ ...planningWindow, start: e.target.value });
                    setFitError("");
                  }}
                />
              </label>
              <label className="task-field">
                <span>Finish planning by</span>
                <input
                  type="time"
                  value={planningWindow.end}
                  onChange={(e) => {
                    setWindow({ ...planningWindow, end: e.target.value });
                    setFitError("");
                  }}
                />
              </label>
              <label className="task-field">
                <span>Break between tasks</span>
                <select
                  value={planningWindow.gap}
                  onChange={(e) => {
                    setWindow({ ...planningWindow, gap: Number(e.target.value) });
                    setFitError("");
                  }}
                >
                  {[0, 5, 10, 15].map((gap) => (
                    <option key={gap} value={gap}>
                      {gap === 0 ? "No break" : `${gap} minutes`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              className="task-small-action"
              disabled={!picks.some((id) => state.tasks.some((t) => t.id === id && !t.completedAt))}
              onClick={() => {
                const result = findPlanSpace(state.tasks, date, picks, slots, planningWindow);
                setMessage("");
                if ("error" in result) {
                  setFitError(result.error);
                  return;
                }
                setFitError("");
                if (result.added.length) {
                  setUndo({ picks: [...picks], slots: { ...slots } });
                  setSlots(result.slots);
                }
                setMessage(
                  result.added.length
                    ? `${result.added.length} ${result.added.length === 1 ? "time found" : "times found"}. Review the draft below, then save when you’re ready.`
                    : "Your priorities already have times. Clear a task’s time to find a new space for it.",
                );
              }}
            >
              <CalendarDays size={16} />
              Find space
            </button>
            {fitError && (
              <p className="planner-fit-error" role="alert">
                {fitError}
              </p>
            )}
          </details>
          {(message || undo) && (
            <div className="planner-feedback">
              {message && <p role="status">{message}</p>}
              {undo && (
                <button
                  type="button"
                  className="task-small-action"
                  onClick={() => {
                    setPicks(undo.picks);
                    setSlots(undo.slots);
                    setUndo(null);
                    setError("");
                    setFitError("");
                    setMessage("Last suggestion undone. Your previous choices are back.");
                  }}
                >
                  Undo last suggestion
                </button>
              )}
            </div>
          )}
          {timeline.length > 0 && (
            <ol className="planner-timeline" aria-label="Priority time preview">
              {timeline.map((t) => (
                <li key={t.id}>
                  <time>{t.dueTime}</time>
                  <span>
                    {t.title}
                    <small>{t.completedAt ? "Completed" : `${t.durationMin ?? 30} minutes`}</small>
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p className="planner-draft-note">
            Priority choices and times are kept when you save your day.
          </p>
        </section>
      )}
      {!pending.length && (
        <div className="hub-empty">
          <p>Your day has a little room.</p>
          <p>Add a task to start your plan.</p>
          <button
            type="button"
            className="task-small-action"
            onClick={() => {
              onDone();
              window.dispatchEvent(new Event("ember-quick-capture"));
            }}
          >
            <Plus size={16} />
            Add a task
          </button>
        </div>
      )}
      {pending.length > 6 && (
        <label className="task-field">
          <span>Find a task to prioritize</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your tasks"
          />
        </label>
      )}
      {pending.length > 0 && visible.length === 0 && (
        <p className="text-sm text-muted">No tasks match. Try another search.</p>
      )}
      <div className="planner-task-list">
        {visible.map((task) => (
          <div
            key={task.id}
            className={`planner-pick ${picks.includes(task.id) ? "is-selected" : ""}`}
          >
            <label>
              <input
                type="checkbox"
                checked={picks.includes(task.id)}
                disabled={!picks.includes(task.id) && picks.length >= 3}
                onChange={(e) => {
                  setPicks(
                    e.target.checked ? [...picks, task.id] : picks.filter((id) => id !== task.id),
                  );
                  clearFeedback();
                }}
              />
              <span>
                {task.title}
                <small>
                  {task.completedAt ? "Completed · " : ""}
                  {task.due ? formatDay(task.due, "short") : "Anytime"}
                  {task.priority === "high" ? " · High priority" : ""}
                  {task.repeat !== "none" ? " · this occurrence only" : ""}
                </small>
              </span>
            </label>
            {picks.includes(task.id) && (
              <div className="planner-time">
                <label className="task-field">
                  <span>Time for {task.title}</span>
                  <input
                    type="time"
                    disabled={Boolean(task.completedAt)}
                    value={slots[task.id]?.time || ""}
                    onChange={(e) => {
                      clearFeedback();
                      setSlots({
                        ...slots,
                        [task.id]: { time: e.target.value, minutes: slots[task.id]?.minutes || 30 },
                      });
                    }}
                  />
                </label>
                <label className="task-field">
                  <span>Minutes for {task.title}</span>
                  <input
                    type="number"
                    disabled={Boolean(task.completedAt)}
                    min={5}
                    max={720}
                    step={1}
                    value={slots[task.id]?.minutes ?? 30}
                    onChange={(e) => {
                      clearFeedback();
                      setSlots({
                        ...slots,
                        [task.id]: {
                          time: slots[task.id]?.time || "",
                          minutes: Number(e.target.value),
                        },
                      });
                    }}
                  />
                </label>
              </div>
            )}
          </div>
        ))}
      </div>
      {overlap && (
        <p className="hub-notice" role="status">
          One of your time blocks overlaps another task. Adjust it here, or keep the overlap if it’s
          intentional.
        </p>
      )}
      {(error || draft.error) && (
        <p className="text-sm text-danger" role="alert">
          {error || draft.error}
        </p>
      )}
      <PrimaryButton type="submit" disabled={!validTaskDate(date) || Boolean(draft.error)}>
        Save my day
      </PrimaryButton>
    </form>
  );
}

function WeeklyRecap() {
  const state = useEmber();
  const today = dayKey(new Date());
  const [end, setEnd] = useState(today);
  const recap = weeklyRecap(state, end);
  const total = recap.tasks + recap.habits + recap.minutes;
  return (
    <section className="hub-form" aria-label="Weekly recap">
      <div className="recap-period">
        <button
          className="task-small-action"
          type="button"
          onClick={() => setEnd(shiftDay(end, -7))}
        >
          Previous week
        </button>
        <span>
          {formatDay(shiftDay(end, -6), "short")} – {formatDay(end, "short")}
        </span>
        <button
          className="task-small-action"
          type="button"
          disabled={end >= today}
          onClick={() => setEnd(shiftDay(end, 7) > today ? today : shiftDay(end, 7))}
        >
          Next week
        </button>
      </div>
      <p className="recap-story">
        {total
          ? `You made room for progress on ${recap.activeDays} of 7 days. Every little bit counts.`
          : "A quiet week is still part of the story. Your next small step can start here."}
      </p>
      {state.usingSample && (
        <p className="text-xs text-muted">
          Habit totals include the sample health logs. Tasks and focus sessions use your own logs.
        </p>
      )}
      <dl className="recap-totals">
        <div>
          <dt>Tasks completed</dt>
          <dd>{recap.tasks}</dd>
        </div>
        <div>
          <dt>Habit goals met</dt>
          <dd>{recap.habits}</dd>
        </div>
        <div>
          <dt>Focus minutes</dt>
          <dd>{recap.minutes}</dd>
        </div>
      </dl>
      <div className="recap-days" aria-label="Daily activity">
        {recap.days.map((d) => (
          <div key={d.date}>
            <span>
              {new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" })}
            </span>
            <span
              className={d.tasks || d.habits || d.focus ? "recap-day active" : "recap-day"}
              aria-label={`${d.date}: ${d.tasks} tasks, ${d.habits} habit goals, ${Math.floor(d.focus / 60)} focus minutes`}
            >
              {d.tasks || d.habits || d.focus ? <Check size={18} /> : "—"}
            </span>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted">
        Completed tasks, fulfilled daily habit goals, and finished focus sessions only. Skipped
        tasks don’t count as wins.
      </p>
    </section>
  );
}

export function CompanionCorner() {
  const state = useEmber();
  const progress = companionProgress(state);
  const mood = useCompanionMood();
  const [name, setName] = useState(state.companionName);
  useEffect(() => setName(state.companionName), [state.companionName]);
  return (
    <section className="hub-form" aria-label="Your Samoyed’s space">
      <div className={`companion-room room-level-${progress.level}`}>
        <div className="room-window" aria-hidden="true" />
        {progress.level >= 1 && (
          <span className="room-plant" aria-label="Your cozy corner plant">
            <span />
            <span />
            <i />
          </span>
        )}
        {progress.level >= 2 && (
          <span className="room-books" aria-label="Your little library">
            <BookOpen size={40} />
          </span>
        )}
        {progress.level >= 3 && (
          <span className="room-light" aria-label="Your starlight">
            <Sun size={30} />
          </span>
        )}
        {progress.level >= 4 && (
          <span className="room-keepsake" aria-label="Your milestone keepsake">
            <Sparkles size={25} />
          </span>
        )}
        <CompanionGreeting mood={mood} />
      </div>
      <h3>
        {state.companionName || "Your Samoyed"} · {progress.current.name}
      </h3>
      <p className="text-sm text-muted">{progress.current.detail}</p>
      <div className="room-progress">
        <span>{progress.points} small wins</span>
        {progress.next ? (
          <>
            <progress
              max={progress.next.points}
              value={progress.points}
              aria-label="Progress toward your next room detail"
            />
            <p>
              {progress.next.points - progress.points} more to {progress.next.name.toLowerCase()}.
            </p>
          </>
        ) : (
          <p>Your corner is fully grown. Keep making it yours.</p>
        )}
      </div>
      <form
        className="hub-form"
        onSubmit={(e) => {
          e.preventDefault();
          state.nameCompanion(name);
          toast("Your companion’s name is saved.");
        }}
      >
        <label className="task-field">
          <span>Your Samoyed’s name</span>
          <input
            maxLength={30}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="A name that feels like home"
          />
        </label>
        <button className="task-small-action" type="submit">
          Save companion name
        </button>
      </form>
      <details className="task-tools-disclosure">
        <summary>How your corner grows</summary>
        <p className="text-sm text-muted">
          Each completed task and finished focus session adds a win. Each day you meet a habit goal
          adds one too. Sample health data, skipped tasks, and greetings don’t add wins. Removing
          logs can change your room’s progress.
        </p>
        <ol className="room-milestones">
          {ROOM_LEVELS.map((r) => (
            <li key={r.points}>
              {r.points} wins · {r.name}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
