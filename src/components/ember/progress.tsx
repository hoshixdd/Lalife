import { Bar, BarChart, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { measureUnit } from "@/lib/ember/catalog";
import { dayKey, formatDay, trimNum } from "@/lib/ember/dates";
import {
  dayShowedUp,
  dayTrained,
  epley,
  heatmap,
  prBoard,
  weekStats,
  weeklyVolume,
  weightSeries,
} from "@/lib/ember/metrics";
import { useEmber } from "@/lib/ember/store";
import { cn } from "@/lib/cn";
import { AcroText, Card, CountUp, haptic, SectionLabel } from "./bits";

const tipStyle = {
  background: "var(--color-surface)",
  border: "1px solid var(--color-border)",
  borderRadius: 12,
  color: "var(--color-fg)",
  fontSize: 12,
};

export function Progress() {
  const workouts = useEmber((s) => s.workouts);
  const habits = useEmber((s) => s.habits);
  const habitLogs = useEmber((s) => s.habitLogs);
  const checkins = useEmber((s) => s.checkins);
  const body = useEmber((s) => s.body);
  const exercises = useEmber((s) => s.exercises);
  const units = useEmber((s) => s.profile.units);
  const setTab = useEmber((s) => s.setTab);
  const today = dayKey();
  const stats = weekStats(workouts, habits, habitLogs, checkins, today);
  const weights = weightSeries(body).map((p) => ({ ...p, label: formatDay(p.date, "tiny") }));
  const weeks = weeklyVolume(workouts, today).map((w) => ({
    ...w,
    label: formatDay(w.week, "tiny"),
    tons: Math.round(w.volume),
  }));
  const days = heatmap(today, 12);
  const board = prBoard(workouts, exercises);
  const first = weights[0];
  const last = weights.at(-1);
  const delta = first && last ? last.weight - first.weight : null;
  const latestBody = [...body].sort((a, b) => a.date.localeCompare(b.date)).at(-1);

  return (
    <div className="flex flex-col gap-6 px-4 pt-6 pb-8">
      <header>
        <button type="button" onClick={() => setTab("plan")} className="text-sm text-primary">
          Back to plan
        </button>
        <div className="mt-3">
          <SectionLabel>Trend</SectionLabel>
        </div>
        <p className="mt-2 font-semibold">The long line</p>
        <p className="mt-2 text-muted">The long line. This week, then the months under it.</p>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Sessions" value={String(stats.sessions)} hint="this week" />
        <Stat label="Volume" value={stats.volume ? Math.round(stats.volume).toLocaleString("en-US") : "0"} hint={units} />
        <Stat label="Habits" value={`${stats.habitPct}%`} hint="of days kept" />
        <Stat label="Sleep" value={stats.avgSleep == null ? "—" : `${trimNum(stats.avgSleep)}h`} hint="average" />
      </div>

      <Card>
        <div className="mb-3 flex items-baseline justify-between">
          <SectionLabel>Body weight</SectionLabel>
          {delta != null && (
            <span className="text-xs text-muted tabular-nums">
              {delta > 0 ? "+" : ""}
              {trimNum(delta)} {units}
            </span>
          )}
        </div>
        {weights.length < 2 ? (
          <p className="text-muted">Log weight on two different days and the line appears.</p>
        ) : (
          <div className="ember-chart h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weights} onMouseMove={() => haptic(10)}>
                <XAxis dataKey="label" tick={{ fill: "var(--color-faint)", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={["dataMin - 1", "dataMax + 1"]}
                  width={36}
                  tick={{ fill: "var(--color-faint)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tipStyle} />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="var(--color-warm)"
                  strokeWidth={2}
                  isAnimationActive={false}
                  dot={(props: { cx?: number; cy?: number; index?: number }) => {
                    if (props.index !== weights.length - 1 || props.cx == null || props.cy == null) return <g key={props.index} />;
                    return <circle key={props.index} cx={props.cx} cy={props.cy} r={4} fill="var(--color-primary)" />;
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card>
        <SectionLabel>Weekly volume</SectionLabel>
        <div className="ember-chart mt-3 h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeks} onMouseMove={() => haptic(10)}>
              <XAxis dataKey="label" tick={{ fill: "var(--color-faint)", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tipStyle} />
              <Bar dataKey="tons" isAnimationActive={false} shape={VolumeBar} radius={[6, 6, 0, 0]}>
                {weeks.map((week, index) => (
                  <Cell key={week.label} fill={index === weeks.length - 1 ? "var(--color-move)" : "oklch(0.72 0.18 18 / 0.4)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <SectionLabel>Last 12 weeks</SectionLabel>
        <div className="mt-3 flex gap-2">
          <div className="flex flex-col justify-between py-0.5 text-xs text-faint">
            <span>M</span>
            <span>W</span>
            <span>F</span>
          </div>
          <div className="grid flex-1 grid-flow-col grid-rows-7 gap-1">
            {days.map((d) => {
              const future = d > today;
              const trained = !future && dayTrained(workouts, d);
              const showed = !future && dayShowedUp(habits, habitLogs, workouts, d);
              return (
                <div
                  key={d}
                  title={formatDay(d, "tiny")}
                  className={cn(
                    "aspect-square rounded-sm",
                    future ? "bg-bg" : d === today ? "bg-primary" : trained ? "bg-primary-mute" : showed ? "bg-primary-soft" : "bg-raised",
                  )}
                />
              );
            })}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3 text-xs text-faint">
          <span className="flex items-center gap-1">
            <i className="inline-block size-2.5 rounded-sm bg-raised" /> Quiet
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block size-2.5 rounded-sm bg-primary-soft" /> Showed up
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block size-2.5 rounded-sm bg-primary-mute" /> Trained
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block size-2.5 rounded-sm bg-primary" /> Today
          </span>
        </div>
      </Card>

      <Card>
        <SectionLabel>Marks</SectionLabel>
        {board.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Best sets collect here.</p>
        ) : (
          <ul className="mt-3 flex flex-col">
            {board.map((row) => (
              <li key={row.exercise.id} className="flex items-baseline justify-between gap-3 border-b border-border py-2 last:border-0">
                <span>
                  <span className="block text-sm">{row.exercise.name}</span>
                  <span className="text-xs text-faint">{formatDay(row.when, "tiny")}</span>
                </span>
                <span className="text-right">
                  <span className="block text-sm tabular-nums">
                    {trimNum(row.set.weight)} × {row.set.reps}
                  </span>
                  {row.e1rm != null && (
                    <span className="text-xs text-faint tabular-nums">
                      <AcroText text="e1RM" /> {epley(row.set.weight, row.set.reps)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {latestBody && (
        <Card>
          <SectionLabel>Latest tape</SectionLabel>
          <ul className="mt-3 grid grid-cols-2 gap-y-2 text-sm">
            <Measure label="Waist" value={latestBody.waist} unit={measureUnit(units)} />
            <Measure label="Chest" value={latestBody.chest} unit={measureUnit(units)} />
            <Measure label="Hips" value={latestBody.hips} unit={measureUnit(units)} />
            <Measure label="Arm" value={latestBody.arm} unit={measureUnit(units)} />
          </ul>
          <p className="mt-2 text-xs text-faint">{formatDay(latestBody.date, "short")}</p>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  const numeric = Number(value.replace(/[^0-9.]/g, ""));
  const show = value !== "—" && Number.isFinite(numeric);
  return (
    <div className="rounded-4xl bg-surface p-4">
      <p className="text-xs tracking-widest text-faint uppercase">{label}</p>
      <p className="mt-2 font-display text-3xl tabular-nums">{show && !value.includes("%") && !value.includes("h") ? <CountUp value={numeric} /> : value}</p>
      <p className="mt-1.5 text-sm leading-snug text-faint">{hint}</p>
    </div>
  );
}

function VolumeBar(props: unknown) {
  const bar = props as { x?: number; y?: number; width?: number; height?: number; fill?: string; index?: number };
  const { x = 0, y = 0, width = 0, height = 0, fill = "var(--color-primary-mute)", index = 0 } = bar;
  if (height <= 0) return <g />;
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={6}
      fill={fill}
      className="ember-rise"
      style={{ animationDelay: `${index * 30}ms`, transformBox: "fill-box", transformOrigin: "bottom" }}
    />
  );
}

function Measure({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  return (
    <li>
      <span className="text-faint">{label}</span>
      <span className="mt-0.5 block tabular-nums">{value == null ? "—" : `${trimNum(value)} ${unit}`}</span>
    </li>
  );
}
