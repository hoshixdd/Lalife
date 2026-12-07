const SOUND_KEY = "ember-sound";

export type CelebrateKind = "pr" | "streak" | "goal";

const MILESTONES = new Set([3, 7, 14, 21, 30, 50, 100]);

export function isMilestone(n: number): boolean {
  return MILESTONES.has(n);
}

export function soundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === "on";
  } catch {
    return false;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event("ember-sound"));
}

export function celebrate(kind: CelebrateKind) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("ember-celebrate", { detail: kind }));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced && typeof navigator.vibrate === "function") {
    const pattern = kind === "pr" ? [10, 40, 18] : kind === "streak" ? [12, 30, 12, 30, 28] : [10];
    navigator.vibrate(pattern);
  }
  if (soundOn()) chime(kind);
}

function chime(kind: CelebrateKind) {
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const notes = kind === "pr" ? [523.25, 659.25, 783.99] : kind === "streak" ? [392, 493.88, 587.33] : [440, 554.37];
  const now = ctx.currentTime;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = now + i * 0.08;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.045, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
  window.setTimeout(() => void ctx.close(), 900);
}
