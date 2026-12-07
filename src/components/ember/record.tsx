import { useEffect, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { dayKey, formatClock } from "@/lib/ember/dates";
import { useEmber } from "@/lib/ember/store";
import type { Sport } from "@/lib/ember/types";
import { formatDistance, formatPace } from "@/lib/ember/world";
import { cn } from "@/lib/cn";
import { RouteMark } from "./move";
import { PrimaryButton } from "./bits";

type Point = { lat: number; lng: number; alt: number | null };

const SPORTS: Sport[] = ["run", "walk", "ride", "hike"];

function haversine(a: Point, b: Point): number {
  const r = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

function toRoute(points: Point[]): number[] {
  if (points.length < 2) return [];
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const point of points) {
    minLat = Math.min(minLat, point.lat);
    maxLat = Math.max(maxLat, point.lat);
    minLng = Math.min(minLng, point.lng);
    maxLng = Math.max(maxLng, point.lng);
  }
  const latSpan = Math.max(0.00001, maxLat - minLat);
  const lngSpan = Math.max(0.00001, maxLng - minLng);
  const step = Math.max(1, Math.floor(points.length / 40));
  const route: number[] = [];
  points.forEach((point, index) => {
    if (index % step !== 0 && index !== points.length - 1) return;
    route.push(Math.round(8 + ((point.lng - minLng) / lngSpan) * 84), Math.round(86 - ((point.lat - minLat) / latSpan) * 74));
  });
  return route;
}

export function RecordRun() {
  const units = useEmber((s) => s.profile.units);
  const closeRecord = useEmber((s) => s.closeRecord);
  const logActivity = useEmber((s) => s.logActivity);
  const hinted = useEmber((s) => s.recordSport);
  const planned = useEmber((s) => s.plans.find((item) => item.date === dayKey() && !item.done && item.sport));
  const seeded = hinted && SPORTS.includes(hinted) ? hinted : planned?.sport && SPORTS.includes(planned.sport) ? planned.sport : "run";
  const [sport, setSport] = useState<Sport>(seeded);
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [distance, setDistance] = useState(0);
  const [moving, setMoving] = useState(0);
  const [elev, setElev] = useState(0);
  const [points, setPoints] = useState<Point[]>([]);
  const [hr, setHr] = useState<number | null>(null);
  const [hrMax, setHrMax] = useState<number | null>(null);
  const [hrSum, setHrSum] = useState(0);
  const [hrCount, setHrCount] = useState(0);
  const [error, setError] = useState("");
  const last = useRef<Point | null>(null);
  const lastTick = useRef<number | null>(null);
  const watch = useRef<number | null>(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    };
  }, []);

  const pace = distance > 20 && moving > 0 ? (moving / distance) * (units === "lb" ? 1609.344 : 1000) : 0;

  const begin = () => {
    if (!navigator.geolocation) {
      setError("This phone has no GPS the browser can use.");
      return;
    }
    setError("");
    setLive(true);
    setPaused(false);
    pausedRef.current = false;
    lastTick.current = Date.now();
    watch.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next: Point = { lat: pos.coords.latitude, lng: pos.coords.longitude, alt: pos.coords.altitude };
        if (pos.coords.accuracy > 40) return;
        const prev = last.current;
        last.current = next;
        setPoints((rows) => [...rows, next]);
        if (!prev || pausedRef.current) {
          lastTick.current = Date.now();
          return;
        }
        const step = haversine(prev, next);
        const tick = Date.now();
        const dt = lastTick.current == null ? 0 : Math.max(0, (tick - lastTick.current) / 1000);
        lastTick.current = tick;
        if (step < 1 || step > 80) return;
        setDistance((n) => n + step);
        setMoving((n) => n + dt);
        if (prev.alt != null && next.alt != null && next.alt > prev.alt) setElev((n) => n + (next.alt! - prev.alt!));
      },
      () => {
        setError("Location is off. Turn it on to record the path.");
        setLive(false);
        setPaused(false);
        pausedRef.current = false;
        if (watch.current != null) {
          navigator.geolocation.clearWatch(watch.current);
          watch.current = null;
        }
      },
      { enableHighAccuracy: true, maximumAge: 1000 },
    );
  };

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    lastTick.current = Date.now();
  };

  const connectHr = async () => {
    const bluetooth = (navigator as Navigator & { bluetooth?: { requestDevice: (opts: { filters: { services: string[] }[] }) => Promise<BluetoothDeviceLike> } }).bluetooth;
    if (!bluetooth) {
      toast("This browser has no heart-rate strap connection.");
      return;
    }
    try {
      const device = await bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      const server = await device.gatt?.connect();
      const service = await server?.getPrimaryService("heart_rate");
      const characteristic = await service?.getCharacteristic("heart_rate_measurement");
      await characteristic?.startNotifications();
      characteristic?.addEventListener("characteristicvaluechanged", (event) => {
        const value = (event.target as { value?: DataView } | null)?.value;
        if (!value) return;
        const bpm = value.getUint8(0) & 1 ? value.getUint16(1, true) : value.getUint8(1);
        if (bpm < 30 || bpm > 230) return;
        setHr(bpm);
        setHrMax((max) => (max == null ? bpm : Math.max(max, bpm)));
        setHrSum((sum) => sum + bpm);
        setHrCount((count) => count + 1);
      });
      toast(device.name ? `Reading ${device.name}` : "Heart rate connected.");
    } catch {
      toast("No strap connected.");
    }
  };

  const save = () => {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    if (distance < 30 || moving < 10) {
      toast("Too short to keep.");
      closeRecord();
      return;
    }
    const match = useEmber.getState().plans.find((item) => item.date === dayKey() && !item.done && item.sport === sport);
    const names = logActivity({
      sport,
      name: sport === "walk" ? "Easy walk" : sport === "ride" ? "Ride" : sport === "hike" ? "Hike" : "Run",
      distanceM: Math.round(distance),
      movingSec: Math.round(moving),
      elevM: Math.round(elev),
      avgHr: hrCount > 0 ? Math.round(hrSum / hrCount) : null,
      maxHr: hrMax,
      feel: 3,
      notes: "",
      gearId: null,
      route: toRoute(points),
      planId: match?.id ?? null,
    });
    toast(names.length ? `Segment mark · ${names[0]}` : "Effort saved.");
    closeRecord();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="safe-top glass mx-3 mt-2 flex items-center gap-2 rounded-full px-2 py-1">
        <button type="button" onClick={closeRecord} aria-label="Back" className="press flex size-11 items-center justify-center rounded-full text-muted">
          <ChevronLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl">Live</h1>
          <p className="text-sm text-muted">{paused ? "Paused" : live ? "GPS on" : "Ready when you are"}</p>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5">
        <div className="grid grid-cols-4 gap-2">
          {SPORTS.map((item) => (
            <button
              key={item}
              type="button"
              disabled={live}
              onClick={() => setSport(item)}
              className={cn("h-11 rounded-full text-sm capitalize", sport === item ? "bg-surface text-primary" : "text-muted")}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="ember-hero text-center">
          <p className="hero-num">
            {trimDistance(distance, units, sport)}
            <span className="hero-unit">{units === "lb" && sport !== "swim" ? "mi" : "km"}</span>
          </p>
          <p className="ember-label mt-3">{formatClock(moving * 1000)} moving{pace > 0 ? ` · ${formatPace(pace)} pace` : ""}</p>
          <p className="mt-2 text-sm text-muted">{hr ? `${hr} bpm` : "No heart rate yet"}{elev > 1 ? ` · ${Math.round(elev)} m up` : ""}</p>
        </div>
        <div className="ember-card flex h-40 items-center justify-center rounded-3xl p-3">
          {points.length > 1 ? <RouteMark points={toRoute(points)} className="h-32 w-full text-[var(--color-move)]" /> : <p className="text-muted">The path draws once GPS has a fix.</p>}
        </div>
        {error && <p className="text-muted">{error}</p>}
        <button type="button" onClick={() => void connectHr()} className="press h-12 text-sm text-primary">
          Connect a heart-rate strap
        </button>
        {!live ? (
          <PrimaryButton onClick={begin}>Start</PrimaryButton>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={togglePause} className="press h-14 rounded-full border border-border bg-surface font-semibold">
              {paused ? "Resume" : "Pause"}
            </button>
            <button type="button" onClick={save} className="press glass-cta h-14 rounded-full font-semibold">
              Save
            </button>
          </div>
        )}
        <p className="text-sm text-muted">A segment you already own is timed from this effort. Nobody else is on it.</p>
      </div>
    </div>
  );
}

function trimDistance(meters: number, units: "lb" | "kg", sport: Sport): string {
  const shown = formatDistance(meters, units, sport);
  return shown.replace(/[^\d.]/g, "") || "0";
}

type BluetoothDeviceLike = {
  name?: string;
  gatt?: {
    connect: () => Promise<{
      getPrimaryService: (service: string) => Promise<{
        getCharacteristic: (name: string) => Promise<{
          startNotifications: () => Promise<void>;
          addEventListener: (name: string, fn: (event: Event) => void) => void;
        }>;
      }>;
    }>;
  };
};
