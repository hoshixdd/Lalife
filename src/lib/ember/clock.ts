export const BOOT = new Date();

declare global {
  interface Window {
    __EMBER_NOW__?: string;
  }
}

export function bootIso(): string {
  if (typeof window !== "undefined" && window.__EMBER_NOW__) return window.__EMBER_NOW__;
  return BOOT.toISOString();
}

export function bootDate(): Date {
  return new Date(bootIso());
}

let localClock = false;

export function isLocalClock(): boolean {
  return localClock;
}

export function enableLocalClock(): void {
  localClock = true;
}
