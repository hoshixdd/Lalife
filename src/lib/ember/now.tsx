import { createContext, useContext, type ReactNode } from "react";
import { bootDate } from "./clock";

const NowContext = createContext<Date>(bootDate());

export function NowProvider({ now, children }: { now: Date; children: ReactNode }) {
  return <NowContext.Provider value={now}>{children}</NowContext.Provider>;
}

export function useNow(): Date {
  return useContext(NowContext);
}
