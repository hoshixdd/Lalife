import { useEmber } from "./store";
import { TASK_LISTS } from "./tasks";

export function useTaskLists() {
  const custom = useEmber((s) => s.taskLists);
  return [...Object.entries(TASK_LISTS).map(([id, name]) => ({ id, name })), ...custom];
}
