import { LifeSearch } from "./life-search";
import { QuickCapture } from "./task-shortcuts";
import { Companion } from "./companion";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Home, ListTodo, CircleUser, Dumbbell, GraduationCap, Plus, Sun, Utensils, Heart, ShieldCheck, Sparkles, ArrowUpRight } from "./icons";
import { Toaster, toast } from "sonner";
import { bootDate, enableLocalClock } from "@/lib/ember/clock";
import { dayKey, formatClock, trimNum } from "@/lib/ember/dates";
import { activeWorkout, getProgram, macrosFor, nextDay, streak } from "@/lib/ember/metrics";
import { displayDistance, distanceUnit, weekActual } from "@/lib/ember/world";
import { NowProvider } from "@/lib/ember/now";
import { useEmber } from "@/lib/ember/store";
import type { Tab } from "@/lib/ember/types";
import { cn } from "@/lib/cn";
import { CountUp, Skeleton } from "./bits";
import { Session } from "./session";
import { RecordRun } from "./record";
import { TaskReminders } from "./task-reminders";
import { TaskHub } from "./tasks";
import { Today } from "./today";
import { Move } from "./move";
import { Plan } from "./plan";
import { Study } from "./study";
import { Fuel } from "./fuel";
import { Train } from "./train";
import { You } from "./you";
import { Burst } from "./burst";

const Progress = lazy(() => import("./progress").then((m) => ({ default: m.Progress })));

const NAV: { id: "today" | "tasks" | "train" | "study" | "fuel" | "you"; label: string; icon: typeof Sun }[] = [
  { id: "today", label: "Today", icon: Home },
  { id: "tasks", label: "Tasks", icon: ListTodo },
  { id: "train", label: "Train", icon: Dumbbell },
  { id: "study", label: "Study", icon: GraduationCap },
  { id: "fuel", label: "Fuel", icon: Utensils },
  { id: "you", label: "You", icon: CircleUser },
];

function inTrain(tab: Tab) {
  return tab === "move" || tab === "train" || tab === "plan" || tab === "progress";
}

export function Shell() {
  const [now, setNow] = useState(() => bootDate());
  useEffect(() => {
    const navigateTabs = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
      const current = event.target;
      if (!(current instanceof HTMLElement) || current.getAttribute("role") !== "tab") return;
      const list = current.closest('[role="tablist"]');
      if (!list || current.closest("[inert]")) return;
      const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
        .filter((tab) => !tab.disabled && tab.getAttribute("aria-disabled") !== "true" && tab.getClientRects().length > 0);
      const index = tabs.indexOf(current as HTMLButtonElement);
      if (index < 0) return;
      const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
        (index + (["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1) + tabs.length) % tabs.length;
      event.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    };
    document.addEventListener("keydown", navigateTabs);
    return () => document.removeEventListener("keydown", navigateTabs);
  }, []);
  const [dialogOpen, setDialogOpen] = useState(false);
  useEffect(() => {
    const read = () => setDialogOpen(Boolean(document.querySelector('[role="dialog"]')));
    const observer = new MutationObserver(read);
    observer.observe(document.body, { childList: true, subtree: true });
    read();
    return () => observer.disconnect();
  }, []);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const read = () => setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const from = dayKey(bootDate());
    void Promise.resolve(useEmber.persist.rehydrate()).then(() => {
      enableLocalClock();
      const to = dayKey(new Date());
      if (from !== to && useEmber.getState().usingSample) {
        const [fy, fm, fd] = from.split("-").map(Number);
        const [ty, tm, td] = to.split("-").map(Number);
        const delta = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
        useEmber.getState().shiftDates(delta);
      }
        useEmber.getState().pullMissedForward();
        setNow(new Date());
    });
  }, []);

  return (
    <NowProvider now={now}>
      <Toaster
        theme={theme}
        position={dialogOpen ? "top-center" : "bottom-center"}
        offset={dialogOpen ? 24 : 100}
        mobileOffset={{ top: dialogOpen ? 24 : 100, bottom: dialogOpen ? 24 : 100, left: 16, right: 16 }}
        closeButton
        toastOptions={{
          style: {
            background: "var(--color-surface)",
            color: "var(--color-fg)",
            border: "1px solid var(--color-border)",
          },
        }}
      />
      <Frame />
      <TaskReminders />
    </NowProvider>
  );
}

function pulse(ms: number) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof navigator.vibrate === "function") navigator.vibrate(ms);
}

function screenTitle(tab: Tab) {
  if (tab === "today") return "Today";
  if (tab === "tasks") return "Tasks";
  if (tab === "study") return "Study";
  if (tab === "fuel") return "Fuel";
  if (tab === "you") return "You";
  return "Train";
}

function Frame() {
  return (
    <div className="ember-frame bg-canvas text-fg">
      <DesktopRail />
      <div className="ember-phone relative">
        <div className="ember-mesh" aria-hidden="true">
          <span className="ember-noise" />
        </div>

        <Phone />
        <Burst />
        <div id="ember-sheet-root" className="pointer-events-none absolute inset-0 z-40" />
      </div>
      <SideStats />
      <RestWatcher />

    </div>
  );
}

function DesktopRail() {
  const tab = useEmber((s) => s.tab);
  const setTab = useEmber((s) => s.setTab);
  const name = useEmber((s) => s.profile.name);
  return <aside className="clay-rail">
    <div className="clay-brand"><span className="clay-brand-mark"><Sparkles size={25} strokeWidth={1.6} /></span><div><strong>Ember</strong><span>A little everyday care</span></div></div>
    <nav aria-label="Sections" role="tablist" className="clay-side-nav">{NAV.map((item) => { const Icon = item.icon; const active = item.id === "train" ? inTrain(tab) : tab === item.id; return <button key={item.id} type="button" role="tab" aria-label={item.label} aria-selected={active} onClick={() => setTab(item.id)}><span className="clay-nav-icon"><Icon size={20} strokeWidth={1.7} /></span><span>{item.label}</span>{active && <span className="clay-nav-dot" />}</button>; })}</nav>
    <div className="clay-rail-note"><Heart size={18} /><p>Good days start<br />with small things.</p></div>
    <button type="button" className="clay-profile" onClick={() => setTab("you")}><span className="clay-avatar">{(name.trim()[0] || "Y").toUpperCase()}</span><span><strong>{name || "Your space"}</strong><small>Your space</small></span><ArrowUpRight size={15} /></button>
    <p className="clay-local-note"><ShieldCheck size={13} />Private, on this device</p>
  </aside>;
}

function Phone() {
  const tab = useEmber((s) => s.tab);
  const sessionOpen = useEmber((s) => s.sessionOpen);
  const recordOpen = useEmber((s) => s.recordOpen);
  const setTab = useEmber((s) => s.setTab);
  const active = useEmber((s) => s.workouts.some((w) => !w.finishedAt));
  const inSession = sessionOpen && active;
  const closeSession = useEmber((s) => s.closeSession);
  const scroller = useRef<HTMLElement>(null);
  const lastY = useRef(0);
  const touchY = useRef<number | null>(null);
  const touchX = useRef<number | null>(null);
  const [compact, setCompact] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pull, setPull] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void import("./progress");
    }, 150);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el || inSession) return;
    el.scrollTop = 0;
    setScrolled(false);
    setCompact(false);
    lastY.current = 0;
  }, [tab, inSession]);

  if (inSession) {
    return (
      <main
        className="relative z-10 flex min-h-0 flex-1 flex-col"
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const x0 = touchX.current;
          const x1 = e.changedTouches[0]?.clientX ?? x0 ?? 0;
          if (x0 != null && x0 < 28 && x1 - x0 > 72) closeSession();
          touchX.current = null;
        }}
      >
        <Session />
      </main>
    );
  }

  if (recordOpen) {
    return (
      <main className="relative z-10 flex min-h-0 flex-1 flex-col">
        <RecordRun />
      </main>
    );
  }

  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col">
      <header className="clay-appbar"><p><Heart size={15} /> A little progress, a little peace.</p><span><ShieldCheck size={14} /> Saved on this device</span></header>
      {scrolled && (
        <div className="ember-inline-title">
          <span className="glass glass-thick">{screenTitle(tab)}</span>
        </div>
      )}
      <main
        ref={scroller}
        className="clay-scroller safe-top min-h-0 flex-1 overflow-y-auto pb-36"
        onScroll={(e) => {
          const y = e.currentTarget.scrollTop;
          setScrolled(y > 76);
          if (y > lastY.current + 6 && y > 48) setCompact(true);
          else if (y < lastY.current - 6) setCompact(false);
          lastY.current = y;
        }}
        onTouchStart={(e) => {
          touchY.current = e.touches[0]?.clientY ?? null;
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchMove={(e) => {
          const y0 = touchY.current;
          const el = scroller.current;
          if (y0 == null || !el || el.scrollTop > 0) return;
          const dy = (e.touches[0]?.clientY ?? y0) - y0;
          if (dy > 0) setPull(Math.min(64, dy * 0.35));
        }}
        onTouchEnd={(e) => {
          const x0 = touchX.current;
          const x1 = e.changedTouches[0]?.clientX ?? x0 ?? 0;
          if (x0 != null && x0 < 28 && x1 - x0 > 72 && tab === "progress") setTab("plan");
          if (pull > 48) toast("Already up to date. The log is on this phone.");
          setPull(0);
          touchY.current = null;
          touchX.current = null;
        }}
      >
        {pull > 8 && (
          <p className="ember-label px-4 pt-2 text-center" role="status">
            {pull > 48 ? "Release to refresh" : "Pull to refresh"}
          </p>
        )}
        <OfflineNote />
        <div hidden={tab !== "today"} inert={tab !== "today"}>
          <Today />
        </div>
        <div hidden={tab !== "tasks"} inert={tab !== "tasks"}><TaskHub /></div>
        <div hidden={!inTrain(tab)} inert={!inTrain(tab)}>
          <TrainFrame tab={tab} />
        </div>
        <div hidden={tab !== "study"} inert={tab !== "study"}>
          <Study />
        </div>
        <div hidden={tab !== "fuel"} inert={tab !== "fuel"}>
          <Fuel />
        </div>
        <div hidden={tab !== "you"} inert={tab !== "you"}>
          <You />
        </div>
      </main>
      <NowPlaying />
      <div className="ember-edge-top" aria-hidden="true" />
      <div className="ember-edge-bot" aria-hidden="true" />
      <LifeSearch />
      <QuickCapture />
      <Fab />
      <Nav compact={compact} />
    </div>
  );
}

function ScreenSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 pt-6" aria-hidden="true">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-12 w-3/4" />
      <Skeleton className="h-36 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

function OfflineNote() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  if (online) return null;
  return (
    <p role="status" className="bg-raised px-4 py-3 text-muted">
      You’re offline. The log still works on this phone. The coach waits until you’re back.
    </p>
  );
}

function TrainFrame({ tab }: { tab: Tab }) {
  const setTab = useEmber((s) => s.setTab);
  const seg = tab === "move" ? "move" : tab === "plan" || tab === "progress" ? "plan" : "train";
  const items = [
    ["move", "Move"],
    ["train", "Lift"],
    ["plan", "Plan"],
  ] as const;
  return (
    <div className="clay-section clay-train">
      <header className="clay-section-heading">
        <h1>Train</h1><p>Move in a way that feels like you.</p>
      </header>
      <div className="ember-sticky px-4 py-2">
        <div role="tablist" aria-label="Train" className="glass glass-thick grid grid-cols-3 gap-1 rounded-full p-1">
          {items.map(([id, label]) => {
            const on = id === seg;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(id)}
                className={cn("press relative h-11 rounded-full", on ? "text-primary" : "text-muted")}
              >
                {label}
                <span className={cn("absolute bottom-1.5 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full", on ? "bg-primary" : "bg-transparent")} />
              </button>
            );
          })}
        </div>
      </div>
      {tab === "move" && <Move />}
      {tab === "train" && <Train />}
      {tab === "plan" && <Plan />}
      {tab === "progress" ? (
        <Suspense fallback={<ScreenSkeleton />}>
          <Progress />
        </Suspense>
      ) : null}
    </div>
  );
}

function NowPlaying() {
  const rest = useEmber((s) => s.rest);
  const openSession = useEmber((s) => s.openSession);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!rest) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [rest]);
  if (!rest || rest.endsAt - now <= 0) return null;
  return (
    <button type="button" onClick={openSession} className="ember-now ember-card">
      <span className="text-muted">Rest</span>
      <span className="text-xl font-semibold text-primary tabular-nums">{formatClock(rest.endsAt - now)}</span>
    </button>
  );
}

function Fab() {
  const tab = useEmber((s) => s.tab);
  const workouts = useEmber((s) => s.workouts);
  const programId = useEmber((s) => s.programId);
  const openSession = useEmber((s) => s.openSession);
  const startWorkout = useEmber((s) => s.startWorkout);
  const active = workouts.find((w) => !w.finishedAt);
  if (tab === "tasks" || tab === "study" || tab === "you" || tab === "progress") return null;
  const label = tab === "fuel" ? "Log a meal" : tab === "move" ? "Log an effort" : active ? "Resume session" : "Start session";
  return (
    <button
      type="button"
      className="ember-fab press"
      aria-label={label}
      onClick={() => {
        pulse(18);
        if (tab === "fuel") {
          window.dispatchEvent(new Event("ember-fuel-log"));
          return;
        }
        if (tab === "move") {
          window.dispatchEvent(new Event("ember-move-log"));
          return;
        }
        if (active) {
          openSession();
          return;
        }
        const next = upcomingDay(workouts, programId);
        startWorkout(next.id, next.name, next.exerciseIds);
      }}
    >
      <Plus className="size-7" strokeWidth={2.25} />
    </button>
  );
}

function upcomingDay(workouts: ReturnType<typeof useEmber.getState>["workouts"], programId: string) {
  const program = getProgram(programId);
  const day = nextDay(workouts, program);
  return { id: day.id, name: day.name, exerciseIds: day.exercises.map((e) => e.exerciseId) };
}

function Nav({ compact }: { compact: boolean }) {
  const tab = useEmber((s) => s.tab);
  const setTab = useEmber((s) => s.setTab);
  const training = useEmber((s) => s.workouts.some((w) => !w.finishedAt));
  const pill = useRef<HTMLSpanElement>(null);
  const index = NAV.findIndex((item) => (item.id === "train" ? inTrain(tab) : tab === item.id));
  const safeIndex = index < 0 ? 0 : index;

  const go = (id: (typeof NAV)[number]["id"]) => {
    pulse(10);
    const el = pill.current;
    if (el) {
      el.classList.remove("is-land");
      void el.offsetWidth;
      el.classList.add("is-land");
    }
    const run = () => {
      if (id === "train") {
        if (!inTrain(tab)) setTab("train");
        return;
      }
      setTab(id);
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && typeof document.startViewTransition === "function") {
      document.startViewTransition(run);
      return;
    }
    run();
  };

  return (
    <nav className="ember-tabbar glass" data-compact={compact ? "true" : "false"} aria-label="Sections" role="tablist">
      <span ref={pill} className="ember-pill" style={{ transform: `translateX(${safeIndex * 100}%)` }} aria-hidden="true" />
      {NAV.map((item) => {
        const Icon = item.icon;
        const on = item.id === "train" ? inTrain(tab) : tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-label={item.label}
            aria-selected={on}
            onClick={() => go(item.id)}
            className={cn("press flex h-full min-h-0 min-w-0 flex-col items-center justify-center gap-1", on ? "text-primary" : "text-muted")}
          >
            <span className="relative flex size-6 items-center justify-center">
              <Icon className="size-5" strokeWidth={1.75} />
              {item.id === "train" && training && <span className="absolute -top-0.5 -right-1 size-1.5 rounded-full bg-primary" />}
            </span>
            <span className="tab-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function SideStats() {
  const profile = useEmber((s) => s.profile);
  const habits = useEmber((s) => s.habits);
  const habitLogs = useEmber((s) => s.habitLogs);
  const workouts = useEmber((s) => s.workouts);
  const meals = useEmber((s) => s.meals);
  const targets = useEmber((s) => s.targets);
  const body = useEmber((s) => s.body);
  const activities = useEmber((s) => s.activities);
  const today = dayKey();
  const run = streak(habits, habitLogs, workouts, today);
  const protein = macrosFor(meals, today).protein;
  const open = activeWorkout(workouts);
  const weight = [...body].filter((b) => b.weight != null).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const foot = weekActual(activities, workouts, today).runM;

  return (
    <aside className="clay-insights">
      <header><span className="clay-small-icon"><Sun size={20} /></span><h2>Your rhythm</h2><p>Every small step adds up.</p></header>
      <dl className="clay-rhythm">
        <div>
          <dt className="text-xs tracking-widest text-faint uppercase">Streak</dt>
          <dd className="font-display text-4xl tabular-nums">
            <CountUp value={run} />
          </dd>
        </div>
        <div>
          <dt className="text-xs tracking-widest text-faint uppercase">Week on foot</dt>
          <dd className="font-display text-4xl tabular-nums">
            {trimNum(displayDistance(foot, profile.units, "run"))}
            <span className="ml-1 font-sans text-base text-muted">{distanceUnit(profile.units, "run")}</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs tracking-widest text-faint uppercase">Protein today</dt>
          <dd className="font-display text-4xl tabular-nums">
            <CountUp value={protein} />
            <span className="ml-1 font-sans text-base text-muted">/ {targets.protein}g</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs tracking-widest text-faint uppercase">{open ? "Open session" : "Latest weight"}</dt>
          <dd className="font-display text-4xl">
            {open ? open.name : weight?.weight != null ? `${trimNum(weight.weight)} ${profile.units}` : "—"}
          </dd>
        </div>
      </dl>
      <div className="clay-side-companion"><Companion mood="sleep" decorative /><p>Here for the little wins.</p><span>One day at a time.</span></div>
    </aside>
  );
}

function RestWatcher() {
  const rest = useEmber((s) => s.rest);
  const flagged = useRef<number | null>(null);

  useEffect(() => {
    if (!rest) {
      flagged.current = null;
      return;
    }
    const tick = () => {
      if (Date.now() >= rest.endsAt && flagged.current !== rest.endsAt) {
        flagged.current = rest.endsAt;
        toast("Rest’s up.");
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [rest]);

  return null;
}
