import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ListTodo, CircleUser, Dumbbell, GraduationCap, Plus, Sun, Utensils } from "lucide-react";
import { Toaster, toast } from "sonner";
import { bootDate, enableLocalClock } from "@/lib/ember/clock";
import { dayKey, formatClock, hourOf, trimNum } from "@/lib/ember/dates";
import { activeWorkout, checkinOn, getProgram, macrosFor, nextDay, readiness, streak } from "@/lib/ember/metrics";
import { displayDistance, distanceUnit, weekActual } from "@/lib/ember/world";
import { NowProvider, useNow } from "@/lib/ember/now";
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
  { id: "today", label: "Today", icon: Sun },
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
        position="bottom-center"
        offset={88}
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
      <aside className="hidden h-dvh flex-col justify-end px-12 pb-16 lg:flex">
        <p className="ember-label">Pocket companion</p>
        <p className="mt-4 font-display text-6xl leading-none font-bold">Ember</p>
        <p className="mt-4 max-w-sm text-muted">Daily tasks, lifting, miles, meals, and a little room to focus.</p>
      </aside>
      <div className="ember-phone relative lg:border-x lg:border-border">
        <div className="ember-mesh" aria-hidden="true">
          <span className="ember-noise" />
        </div>
        <svg className="pointer-events-none absolute size-0" aria-hidden="true">
          <filter id="lg" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage id="lg-map" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale="44" xChannelSelector="R" yChannelSelector="G" result="dr" />
            <feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale="52" xChannelSelector="R" yChannelSelector="G" result="dg" />
            <feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale="60" xChannelSelector="R" yChannelSelector="G" result="db" />
            <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
            <feBlend in="r" in2="g" mode="screen" result="rg" />
            <feBlend in="rg" in2="b" mode="screen" result="refr" />
            <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="bump" />
            <feSpecularLighting in="bump" surfaceScale="8" specularConstant="1.2" specularExponent="22" lightingColor="#fff" result="spec">
              <fePointLight id="lg-light" x="120" y="-30" z="120" />
            </feSpecularLighting>
            <feComposite in="spec" in2="SourceAlpha" operator="in" result="rim" />
            <feComposite in="refr" in2="rim" operator="arithmetic" k1="0" k2="1" k3="0.7" k4="0" />
          </filter>
        </svg>
        <Phone />
        <Burst />
        <div id="ember-sheet-root" className="pointer-events-none absolute inset-0 z-40" />
      </div>
      <SideStats />
      <RestWatcher />
      <Ambient />
    </div>
  );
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
      {scrolled && (
        <div className="ember-inline-title">
          <span className="glass glass-thick">{screenTitle(tab)}</span>
        </div>
      )}
      <main
        ref={scroller}
        className="safe-top min-h-0 flex-1 overflow-y-auto pb-36"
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
    <div>
      <header className="px-4 pt-5">
        <h1>Train</h1>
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
  useGlassLens();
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
    <aside className="hidden h-dvh flex-col justify-end px-12 pb-16 lg:flex">
      <dl className="flex max-w-xs flex-col gap-5">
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
    </aside>
  );
}

function Ambient() {
  const now = useNow();
  const checkins = useEmber((s) => s.checkins);
  useEffect(() => {
    const today = dayKey(now);
    const checkin = checkinOn(checkins, today);
    const score = checkin ? readiness(checkin) : 62;
    const hour = hourOf(now);
    const readinessHue = 250 + (38 - 250) * (Math.max(0, Math.min(100, score)) / 100);
    const tod = hour < 5 || hour >= 22 ? 285 : hour < 11 ? 78 : hour < 17 ? 190 : 350;
    const hue = readinessHue * 0.62 + tod * 0.38;
    const tint = `oklch(0.66 0.16 ${hue.toFixed(1)})`;
    document.querySelectorAll(".ember-phone").forEach((el) => {
      if (el instanceof HTMLElement) el.style.setProperty("--tint", tint);
    });
  }, [now, checkins]);
  return null;
}

function useGlassLens() {
  useEffect(() => {
    const bar = document.querySelector(".ember-tabbar");
    if (!(bar instanceof HTMLElement)) return;
    const ua = navigator as Navigator & {
      userAgentData?: { brands?: { brand: string }[] };
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const brands = ua.userAgentData?.brands ?? [];
    const chromium =
      brands.some((b) => b.brand === "Chromium" || b.brand === "Google Chrome" || b.brand === "HeadlessChrome") ||
      (brands.length === 0 && /Chrome|Chromium/.test(navigator.userAgent) && !/Firefox|Edg\//.test(navigator.userAgent));
    const low =
      window.matchMedia("(prefers-reduced-transparency: reduce)").matches ||
      window.matchMedia("(prefers-contrast: more)").matches ||
      (ua.deviceMemory != null && ua.deviceMemory < 4) ||
      Boolean(ua.connection?.saveData);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    const onPointer = (e: PointerEvent) => {
      if (reducedMotion) return;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const rect = bar.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        bar.style.setProperty("--mx", `${Math.round(px * 100)}%`);
        bar.style.setProperty("--my", `${Math.round(py * 100)}%`);
        const light = document.getElementById("lg-light");
        if (light && chromium && !low) {
          light.setAttribute("x", String(Math.round(rect.width * px)));
          light.setAttribute("y", String(Math.round(rect.height * py - 30)));
        }
      });
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    let orientOn = false;
    const onOrient = (event: DeviceOrientationEvent) => {
      if (reducedMotion || event.gamma == null || event.beta == null) return;
      if (!window.matchMedia("(pointer: coarse)").matches) return;
      const px = 0.5 + Math.max(-1, Math.min(1, event.gamma / 28)) * 0.32;
      const py = 0.45 + Math.max(-1, Math.min(1, (event.beta - 40) / 36)) * 0.28;
      bar.style.setProperty("--mx", `${Math.round(px * 100)}%`);
      bar.style.setProperty("--my", `${Math.round(py * 100)}%`);
      const light = document.getElementById("lg-light");
      const rect = bar.getBoundingClientRect();
      if (light && chromium && !low && rect.width) {
        light.setAttribute("x", String(Math.round(rect.width * px)));
        light.setAttribute("y", String(Math.round(rect.height * py - 30)));
      }
    };
    const armOrient = () => {
      if (orientOn) return;
      orientOn = true;
      window.addEventListener("deviceorientation", onOrient);
    };
    const Orientation = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<PermissionState>;
    };
    const askTilt = () => {
      if (typeof Orientation.requestPermission === "function") {
        void Orientation.requestPermission()
          .then((state) => {
            if (state === "granted") armOrient();
          })
          .catch(() => {});
      }
      window.removeEventListener("pointerdown", askTilt);
    };
    if (typeof Orientation.requestPermission === "function") {
      window.addEventListener("pointerdown", askTilt);
    } else {
      armOrient();
    }

    let timer = 0;
    let ro: ResizeObserver | null = null;
    if (chromium && !low) {
      const paint = () => {
        const rect = bar.getBoundingClientRect();
        const w = Math.max(2, Math.round(rect.width));
        const h = Math.max(2, Math.round(rect.height));
        const url = displacementMap(w, h, h / 2, 22);
        const map = document.getElementById("lg-map");
        if (map) {
          map.setAttribute("href", url);
          map.setAttribute("width", String(w));
          map.setAttribute("height", String(h));
        }
        bar.classList.add("is-refracting");
      };
      paint();
      ro = new ResizeObserver(() => {
        window.clearTimeout(timer);
        timer = window.setTimeout(paint, 120);
      });
      ro.observe(bar);
    }

    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", askTilt);
      window.removeEventListener("deviceorientation", onOrient);
      window.clearTimeout(timer);
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
      bar.classList.remove("is-refracting");
    };
  }, []);
}

function displacementMap(w: number, h: number, radius: number, bezel: number) {
  const max = 180;
  const scale = Math.min(1, max / Math.max(w, h));
  const cw = Math.max(2, Math.round(w * scale));
  const ch = Math.max(2, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(cw, ch);
  const rad = Math.min(radius * (ch / h), Math.min(cw, ch) / 2);
  const bez = Math.max(4, bezel * (ch / h));
  const hw = cw / 2;
  const hh = ch / 2;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const px = x + 0.5 - hw;
      const py = y + 0.5 - hh;
      const qx = Math.abs(px) - (hw - rad);
      const qy = Math.abs(py) - (hh - rad);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const sd = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - rad;
      const dist = -sd;
      let dx = 0;
      let dy = 0;
      if (dist > 0 && dist < bez) {
        const t = (1 - dist / bez) ** 2;
        let nx = 0;
        let ny = 0;
        if (ox > 0 || oy > 0) {
          const len = Math.hypot(ox, oy) || 1;
          nx = (ox / len) * Math.sign(px || 1);
          ny = (oy / len) * Math.sign(py || 1);
        } else if (qx > qy) {
          nx = Math.sign(px || 1);
        } else {
          ny = Math.sign(py || 1);
        }
        dx = -nx * t * 90;
        dy = -ny * t * 90;
      }
      const i = (y * cw + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, 128 + dx));
      img.data[i + 1] = Math.max(0, Math.min(255, 128 + dy));
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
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
