import { useEffect, useMemo, useRef, useState } from "react";
import { Anchor, Bike, Footprints, Heart, Mountain, PersonStanding, Play, Waves } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { formatDay, formatDuration, trimNum } from "@/lib/ember/dates";
import { dayKey } from "@/lib/ember/dates";
import { useEmber } from "@/lib/ember/store";
import type { Activity, GearKind, Sport } from "@/lib/ember/types";
import {
  challengeValue,
  displayDistance,
  distanceUnit,
  effortLabel,
  fastestSplit,
  FEEL_LABEL,
  formatDistance,
  formatElev,
  formatHms,
  formatPace,
  loadOfActivity,
  metersFrom,
  parseClock,
  SPORT_LABEL,
  weekActual,
  zoneOf,
} from "@/lib/ember/world";
import { cn } from "@/lib/cn";
import { Bar, Card, Field, parseNum, PrimaryButton, ScoreDots, SectionLabel, Sheet } from "./bits";

const SPORTS: Sport[] = ["run", "ride", "swim", "hike", "row", "walk"];

const ICONS: Record<Sport, LucideIcon> = {
  run: Footprints,
  ride: Bike,
  swim: Waves,
  hike: Mountain,
  row: Anchor,
  walk: PersonStanding,
};

export function RouteMark({ points, className }: { points: number[]; className?: string }) {
  if (points.length < 4) return null;
  const pairs: string[] = [];
  for (let i = 0; i < points.length - 1; i += 2) pairs.push(`${points[i]},${points[i + 1]}`);
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <polyline points={pairs.join(" ")} fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 6px currentColor)" }} />
    </svg>
  );
}

export function Move() {
  const state = useEmber();
  const today = dayKey();
  const units = state.profile.units;
  const actual = weekActual(state.activities, state.workouts, today);
  const [filter, setFilter] = useState<Sport | "all">("all");
  const [logOpen, setLogOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [gearName, setGearName] = useState("");
  const [gearKind, setGearKind] = useState<GearKind>("shoes");

  const feed = useMemo(() => {
    return [...state.activities]
      .filter((a) => filter === "all" || a.sport === filter)
      .sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));
  }, [state.activities, filter]);

  const detail = state.activities.find((a) => a.id === detailId) ?? null;

  useEffect(() => {
    if (state.composer) setLogOpen(true);
  }, [state.composer]);

  useEffect(() => {
    const openLog = () => setLogOpen(true);
    window.addEventListener("ember-move-log", openLog);
    return () => window.removeEventListener("ember-move-log", openLog);
  }, []);

  return (
    <div className="flex flex-col gap-6 px-4 pt-5 pb-8">
      <header>
        <SectionLabel>Move</SectionLabel>
        <p className="mt-1 text-muted">The miles. Runs, rides, swims, rows. Pace, climb, and the route you actually did.</p>
      </header>

      <Card hero className="flex flex-col gap-3">
        <SectionLabel>This week</SectionLabel>
        <Bar
          label="On foot"
          value={actual.runM}
          max={Math.max(state.weekTargets.runM, 1)}
          hint={`${formatDistance(actual.runM, units, "run")} / ${formatDistance(state.weekTargets.runM, units, "run")}`}
        />
        <Bar
          label="On the bike"
          value={actual.rideM}
          max={Math.max(state.weekTargets.rideM, 1)}
          hint={`${formatDistance(actual.rideM, units, "ride")} / ${formatDistance(state.weekTargets.rideM, units, "ride")}`}
        />
        <p className="text-xs text-faint">Targets live on Plan. Logging an effort moves these.</p>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => state.openRecord()} className="press glass-cta h-14 rounded-full font-semibold">
          Start GPS
        </button>
        <button type="button" onClick={() => setLogOpen(true)} className="press h-14 rounded-full border border-border bg-surface font-semibold">
          Log past
        </button>
      </div>

      {state.routes[0] && (
        <button type="button" onClick={() => setFilter(state.routes[0]?.sport ?? "all")} className="press ember-card grid grid-cols-5 items-center gap-3 rounded-3xl p-4 text-left">
          <div className="col-span-3">
            <SectionLabel>Route</SectionLabel>
            <p className="mt-1 font-display text-2xl leading-tight">{state.routes[0].name}</p>
            <p className="mt-1 text-sm text-muted">
              {state.routes[0].area} · {formatDistance(state.routes[0].distanceM, units, state.routes[0].sport)}
            </p>
          </div>
          <RouteMark points={state.routes[0].route} className="col-span-2 h-28 w-full text-[var(--color-move)]" />
        </button>
      )}

      <div className="ember-noscroll ember-fade flex w-full min-w-0 gap-2 overflow-x-auto pb-1 pe-8">
        <FilterChip on={filter === "all"} label="All" onClick={() => setFilter("all")} />
        {SPORTS.map((sport) => (
          <FilterChip key={sport} on={filter === sport} label={SPORT_LABEL[sport]} onClick={() => setFilter(sport)} />
        ))}
      </div>

      <div>
        <SectionLabel>Efforts</SectionLabel>
        {feed.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nothing in this filter yet. Log one, or switch the filter.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {feed.map((activity) => (
              <li key={activity.id}>
                <button type="button" onClick={() => setDetailId(activity.id)} className="press ember-card flex w-full items-center gap-3 rounded-3xl p-3 text-left">
                  <span className="grid size-14 shrink-0 place-items-center rounded-full bg-raised text-[var(--color-move)]">
                    <Play className="size-6" fill="currentColor" />
                  </span>
                  <ActivityRow activity={activity} units={units} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <SectionLabel>Routes</SectionLabel>
        <ul className="mt-3 flex flex-col gap-2">
          {state.routes.map((route) => {
            const Icon = ICONS[route.sport];
            return (
              <li key={route.id} className="ember-card flex items-center gap-3 rounded-3xl p-3">
                <RouteMark points={route.route} className="h-24 w-32 shrink-0 text-[var(--color-move)]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{route.name}</p>
                  <p className="text-xs text-muted">
                    {SPORT_LABEL[route.sport]} · {formatDistance(route.distanceM, units, route.sport)} · {formatElev(route.elevM, units)}
                  </p>
                  <p className="text-xs text-faint">{route.area}</p>
                </div>
                <Icon className="size-5 shrink-0 text-muted" strokeWidth={1.75} />
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <SectionLabel>Segments</SectionLabel>
        <p className="mt-2 text-sm text-muted">A course is beaten when an effort of that sport covers the distance at a faster average.</p>
        <ul className="mt-3 flex flex-col gap-2">
          {state.segments.map((seg) => (
            <li key={seg.id} className="rounded-4xl border border-border bg-surface px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm">{seg.name}</p>
                <p className="font-display text-2xl tabular-nums">{seg.bestSec > 0 ? formatHms(seg.bestSec) : "—"}</p>
              </div>
              <p className="text-xs text-faint">
                {SPORT_LABEL[seg.sport]} · {formatDistance(seg.distanceM, units, seg.sport)} · {seg.efforts} effort{seg.efforts === 1 ? "" : "s"}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <SectionLabel>Clubs</SectionLabel>
        <ul className="mt-3 flex flex-col gap-2">
          {state.clubs.map((club) => (
            <li key={club.id} className={cn("rounded-4xl border p-4", club.joined ? "border-primary bg-primary-soft" : "border-border bg-surface")}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-2xl">{club.name}</h2>
                <span className="text-xs text-muted tabular-nums">{club.members}</span>
              </div>
              <p className="mt-1 text-sm text-muted">{club.blurb}</p>
              <p className="mt-1 text-xs text-faint">{club.sport === "all" ? "Lift and miles" : SPORT_LABEL[club.sport]}</p>
              <button type="button" onClick={() => state.toggleClub(club.id)} className="press mt-3 text-sm text-primary">
                {club.joined ? "Leave" : "Join"}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <SectionLabel>Challenges</SectionLabel>
        <ul className="mt-3 flex flex-col gap-2">
          {state.challenges.map((challenge) => {
            const value = challengeValue(challenge, state.activities);
            const shown = challengeMeter(challenge.metric, value, challenge.target, units, challenge.sport);
            return (
              <li key={challenge.id} className="rounded-4xl border border-border bg-surface p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-2xl">{challenge.name}</h2>
                  <span className="text-xs text-faint">{challenge.joined ? "In" : "Out"}</span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {formatDay(challenge.start, "tiny")} – {formatDay(challenge.end, "tiny")}
                </p>
                <div className="mt-3">
                  <Bar label="Progress" value={value} max={challenge.target} hint={`${shown.value} / ${shown.target}`} />
                </div>
                <button type="button" onClick={() => state.toggleChallenge(challenge.id)} className="press mt-3 text-sm text-primary">
                  {challenge.joined ? "Leave challenge" : "Join challenge"}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <Card className="flex flex-col gap-3">
        <SectionLabel>Gear</SectionLabel>
        {state.gear.length === 0 ? (
          <p className="text-sm text-muted">Add the shoes or the bike. Distance stacks when you log with them.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {state.gear.map((gear) => (
              <li key={gear.id} className="flex items-center justify-between gap-3">
                <div>
                  <p className={cn("text-sm", gear.retired && "text-faint")}>
                    {gear.name}
                    {gear.retired ? " · retired" : ""}
                  </p>
                  <p className="text-xs text-muted tabular-nums">
                    {formatDistance(gear.distanceM, units, gear.kind === "bike" ? "ride" : "run")}
                  </p>
                </div>
                <button type="button" onClick={() => state.retireGear(gear.id)} className="text-xs text-faint">
                  {gear.retired ? "Restore" : "Retire"}
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex flex-col gap-2 border-t border-border pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            state.addGear({ name: gearName, kind: gearKind });
            setGearName("");
          }}
        >
          <Field label="New gear" value={gearName} onChange={setGearName} placeholder="Daily trainers" />
          <div className="grid grid-cols-3 gap-2">
            {(["shoes", "bike", "other"] as GearKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setGearKind(kind)}
                className={cn("h-11 rounded-full text-sm capitalize", gearKind === kind ? "bg-raised text-primary" : "bg-raised text-muted")}
              >
                {kind}
              </button>
            ))}
          </div>
          <PrimaryButton type="submit" tone="quiet">Add gear</PrimaryButton>
        </form>
      </Card>

      <LogSheet open={logOpen} onClose={() => setLogOpen(false)} />
      <DetailSheet activity={detail} onClose={() => setDetailId(null)} />
    </div>
  );
}

function ActivityRow({ activity, units }: { activity: Activity; units: "lb" | "kg" }) {
  const Icon = ICONS[activity.sport];
  return (
    <div className="flex items-center gap-3">
      <RouteMark points={activity.route} className="h-14 w-14 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{activity.name}</p>
        <p className="text-xs text-muted">
          <Icon className="mr-1 inline size-5" strokeWidth={1.75} />
          {SPORT_LABEL[activity.sport]} · {formatDay(activity.date, "tiny")}
        </p>
        <p className="text-xs text-faint tabular-nums">
          {formatDistance(activity.distanceM, units, activity.sport)} · {effortLabel(activity, units)} · {formatDuration(activity.movingSec * 1000)}
        </p>
      </div>
    </div>
  );
}

function FilterChip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("h-11 shrink-0 rounded-full px-4", on ? "bg-raised text-primary" : "bg-surface text-muted")}
    >
      {label}
    </button>
  );
}

function challengeMeter(
  metric: "distance" | "sessions" | "elev",
  value: number,
  target: number,
  units: "lb" | "kg",
  sport: Sport | "all",
): { value: string; target: string } {
  if (metric === "sessions") return { value: String(Math.round(value)), target: String(target) };
  if (metric === "elev") {
    const to = (n: number) => Math.round(units === "lb" ? n * 3.28084 : n).toLocaleString("en-US");
    const unit = units === "lb" ? "ft" : "m";
    return { value: to(value), target: `${to(target)} ${unit}` };
  }
  const as = sport === "swim" ? "swim" : "run";
  return {
    value: formatDistance(value, units, as).split(" ")[0] ?? "0",
    target: formatDistance(target, units, as),
  };
}

function LogSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const units = useEmber((s) => s.profile.units);
  const gear = useEmber((s) => s.gear);
  const routes = useEmber((s) => s.routes);
  const composer = useEmber((s) => s.composer);
  const clearComposer = useEmber((s) => s.clearComposer);
  const logActivity = useEmber((s) => s.logActivity);
  const [sport, setSport] = useState<Sport>("run");
  const [name, setName] = useState("");
  const [distance, setDistance] = useState("");
  const [time, setTime] = useState("");
  const [elev, setElev] = useState("");
  const [hr, setHr] = useState("");
  const [feel, setFeel] = useState(3);
  const [notes, setNotes] = useState("");
  const [gearId, setGearId] = useState<string | null>(null);
  const [routeId, setRouteId] = useState<string | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [routePoints, setRoutePoints] = useState<number[] | null>(null);
  const [bad, setBad] = useState({ distance: false, time: false });
  const [shake, setShake] = useState(0);
  const wasOpen = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpen.current;
    wasOpen.current = open;
    if (!open) return;
    if (!composer) {
      if (justOpened) setPlanId(null);
      return;
    }
    setSport(composer.sport);
    setName(composer.name);
    setDistance(composer.distanceM ? trimNum(displayDistance(composer.distanceM, units, composer.sport)) : "");
    setTime(composer.durationMin ? String(composer.durationMin) : "");
    setPlanId(composer.planId);
    setRouteId(null);
    setRoutePoints(null);
    clearComposer();
  }, [open, composer, units, clearComposer]);

  const activeGear = gear.filter((g) => !g.retired);

  return (
    <Sheet open={open} title="Log an effort" onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const amount = parseNum(distance);
          const movingSec = parseClock(time);
          if (amount == null || amount <= 0 || movingSec == null) {
            setBad({ distance: amount == null || amount <= 0, time: movingSec == null });
            setShake((n) => n + 1);
            toast("Need a distance and a time.");
            return;
          }
          const elevAmount = parseNum(elev);
          const elevM = elevAmount == null ? 0 : units === "lb" ? elevAmount / 3.28084 : elevAmount;
          const hrN = parseNum(hr);
          const names = logActivity({
            sport,
            name: name.trim() || `${SPORT_LABEL[sport]}`,
            distanceM: metersFrom(amount, units, sport),
            movingSec,
            elevM,
            avgHr: hrN != null && hrN > 0 ? Math.round(hrN) : null,
            feel,
            notes,
            gearId,
            route: routePoints,
            planId,
          });
          if (names.length > 0) toast(`${names.join(", ")} ${names.length === 1 ? "is" : "are"} yours.`);
          else toast("Effort saved.");
          setName("");
          setDistance("");
          setTime("");
          setElev("");
          setHr("");
          setNotes("");
          setPlanId(null);
          onClose();
        }}
      >
        <div className="grid grid-cols-3 gap-2">
          {SPORTS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSport(item)}
              className={cn("h-11 rounded-full text-sm", sport === item ? "bg-raised text-primary" : "bg-raised text-muted")}
            >
              {SPORT_LABEL[item]}
            </button>
          ))}
        </div>
        <Field label="Name" value={name} onChange={setName} placeholder="River path" />
        <div className="grid grid-cols-2 gap-2">
          <Field
            label={`Distance (${distanceUnit(units, sport)})`}
            value={distance}
            invalid={bad.distance}
            shake={shake}
            onChange={(value) => {
              setDistance(value);
              const n = parseNum(value);
              if (n != null && n > 0) setBad((prev) => ({ ...prev, distance: false }));
            }}
            inputMode="decimal"
          />
          <Field
            label="Time (m:ss)"
            value={time}
            invalid={bad.time}
            shake={shake}
            onChange={(value) => {
              setTime(value);
              if (parseClock(value) != null) setBad((prev) => ({ ...prev, time: false }));
            }}
            placeholder="44:10"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label={`Climb (${units === "lb" ? "ft" : "m"})`} value={elev} onChange={setElev} inputMode="decimal" />
          <Field label="Avg heart rate" value={hr} onChange={setHr} inputMode="numeric" placeholder="142" />
        </div>
        <ScoreDots label="Feel" low="Easy" high="Buried" value={feel} onChange={setFeel} />
        <Field label="Note" value={notes} onChange={setNotes} placeholder="Wind, legs, whatever was true" />
        {routes.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs tracking-wide text-faint uppercase">Route</p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setRouteId(null);
                  setRoutePoints(null);
                }}
                className={cn("h-11 rounded-2xl border text-sm", routeId == null ? "border-primary text-fg" : "border-border text-muted")}
              >
                No saved route
              </button>
              {routes.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => {
                    setRouteId(route.id);
                    setRoutePoints(route.route);
                    setSport(route.sport);
                    setDistance(trimNum(displayDistance(route.distanceM, units, route.sport)));
                    setElev(String(Math.round(units === "lb" ? route.elevM * 3.28084 : route.elevM)));
                    setName((current) => current.trim() || route.name);
                  }}
                  className={cn(
                    "h-11 rounded-2xl border px-3 text-left text-sm",
                    routeId === route.id ? "border-primary text-fg" : "border-border text-muted",
                  )}
                >
                  {route.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {activeGear.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs tracking-wide text-faint uppercase">Gear</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGearId(null)}
                className={cn("h-10 rounded-full px-4 text-sm", gearId == null ? "bg-raised text-primary" : "bg-raised text-muted")}
              >
                None
              </button>
              {activeGear.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setGearId(item.id)}
                  className={cn("h-10 rounded-full px-4 text-sm", gearId === item.id ? "bg-raised text-primary" : "bg-raised text-muted")}
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <PrimaryButton type="submit">Save effort</PrimaryButton>
      </form>
    </Sheet>
  );
}

function DetailSheet({ activity, onClose }: { activity: Activity | null; onClose: () => void }) {
  const units = useEmber((s) => s.profile.units);
  const gear = useEmber((s) => s.gear);
  const togglePraise = useEmber((s) => s.togglePraise);
  const deleteActivity = useEmber((s) => s.deleteActivity);
  const saveRoute = useEmber((s) => s.saveRouteFromActivity);
  const [confirm, setConfirm] = useState(false);
  if (!activity) return null;
  const zone = zoneOf(activity.avgHr);
  const fast = fastestSplit(activity);
  const used = gear.find((g) => g.id === activity.gearId);
  return (
    <Sheet
      open
      title={activity.name}
      onClose={() => {
        setConfirm(false);
        onClose();
      }}
    >
      <div className="flex flex-col gap-4">
        <RouteMark points={activity.route} className="h-40 w-full text-primary" />
        <p className="text-sm text-muted">
          {SPORT_LABEL[activity.sport]} · {formatDay(activity.date, "long")}
          {used ? ` · ${used.name}` : ""}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Distance" value={formatDistance(activity.distanceM, units, activity.sport)} />
          <Stat label="Moving" value={formatDuration(activity.movingSec * 1000)} />
          <Stat label={activity.sport === "ride" ? "Speed" : "Pace"} value={effortLabel(activity, units)} />
          <Stat label="Climb" value={formatElev(activity.elevM, units)} />
          <Stat label="Heart" value={activity.avgHr ? `${activity.avgHr}${activity.maxHr ? ` / ${activity.maxHr}` : ""}` : "—"} />
          <Stat label="Load" value={String(loadOfActivity(activity))} />
        </div>
        <p className="text-sm text-muted">
          Felt {FEEL_LABEL[activity.feel] ?? "steady"}.
          {zone ? ` Average heart rate sits in zone ${zone} of 5, off a 190 max.` : ""}
        </p>
        {activity.notes && <p className="text-sm">{activity.notes}</p>}
        {fast && (
          <p className="text-sm text-muted">
            Fastest split {fast.split.label}: {formatPace(fast.secPerKm)} /km
          </p>
        )}
        {activity.splits.length > 1 && (
          <div>
            <SectionLabel>Splits</SectionLabel>
            <ul className="mt-2 flex flex-col">
              {activity.splits.map((split, i) => {
                const secPer = split.distanceM > 0 ? split.sec / (split.distanceM / 1000) : 0;
                return (
                  <li key={`${split.label}-${i}`} className="flex items-baseline justify-between border-t border-border py-2 text-sm tabular-nums">
                    <span className="text-muted">{split.label}</span>
                    <span>{formatHms(split.sec)}</span>
                    <span className="text-faint">{formatPace(secPer)} /km</span>
                    <span className="text-faint">{formatElev(split.elevM, units)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <button type="button" onClick={() => togglePraise(activity.id)} className="press flex h-12 items-center justify-center gap-2 rounded-full bg-raised text-sm">
          <Heart className={cn("size-5", activity.praised && "text-primary")} strokeWidth={1.75} fill={activity.praised ? "currentColor" : "none"} />
          {activity.kudos} kudos
        </button>
        <button
          type="button"
          onClick={() => {
            const saved = saveRoute(activity.id);
            toast(saved ? "Route saved." : "That route is already in the list.");
          }}
          className="h-11 text-sm text-muted"
        >
          Save as a route
        </button>
        <button
          type="button"
          onClick={() => {
            if (!confirm) {
              setConfirm(true);
              return;
            }
            deleteActivity(activity.id);
            toast("Effort removed.");
            setConfirm(false);
            onClose();
          }}
          className="h-11 text-sm text-faint"
        >
          {confirm ? "Tap again to delete" : "Delete effort"}
        </button>
      </div>
    </Sheet>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-raised px-3 py-2">
      <p className="text-xs tracking-wide text-faint uppercase">{label}</p>
      <p className="mt-1 text-sm tabular-nums">{value}</p>
    </div>
  );
}
