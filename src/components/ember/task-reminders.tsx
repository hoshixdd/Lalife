import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { useEmber } from "@/lib/ember/store";
import { taskReminder } from "@/lib/ember/tasks";

const ALERTS_KEY = "lalife-browser-alerts";
const WORKER_SCOPE = "/task-reminders/";

function claimReminder(id: string, token: string): boolean {
  try {
    const raw = JSON.parse(localStorage.getItem("lalife-reminder-receipts") || "{}");
    const entries: Record<string, string> =
      raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const key = `task:${id}`;
    if (entries[key] === token) return false;
    delete entries[key];
    entries[key] = token;
    localStorage.setItem(
      "lalife-reminder-receipts",
      JSON.stringify(Object.fromEntries(Object.entries(entries).slice(-500))),
    );
  } catch {
    /* In-app reminders still work when storage is unavailable. */
  }
  return true;
}

async function browserAlert(id: string, title: string, dueTime: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (localStorage.getItem(ALERTS_KEY) !== "1") return;
  const options: NotificationOptions = {
    body: `Scheduled for ${dueTime}. Open Lalife to see your day.`,
    tag: `lalife-${id}`,
    data: { taskId: id },
  };
  const registration =
    "serviceWorker" in navigator
      ? await navigator.serviceWorker.getRegistration(WORKER_SCOPE)
      : null;
  if (registration?.active) await registration.showNotification(title, options);
  else new Notification(title, options);
}

export function TaskReminders() {
  useEffect(() => {
    function check() {
      if (!useEmber.persist.hasHydrated()) return;
      const state = useEmber.getState();
      const now = Date.now();
      for (const task of state.tasks) {
        const reminder = taskReminder(task);
        if (
          !reminder ||
          reminder.at > now ||
          reminder.at < now - 86400000 ||
          task.reminderSentFor === reminder.token
        )
          continue;
        state.markTaskReminder(task.id, reminder.token);
        if (!claimReminder(task.id, reminder.token)) continue;
        toast(task.title, {
          description: `Scheduled for ${task.dueTime}`,
          duration: 8000,
          action: { label: "View tasks", onClick: () => useEmber.getState().setTab("tasks") },
        });
        void browserAlert(task.id, task.title, task.dueTime ?? "").catch(() => {
          /* The in-app reminder above remains available. */
        });
      }
    }
    const openTasks = (event: MessageEvent) => {
      if (event.data?.type === "lalife-open-tasks") useEmber.getState().setTab("tasks");
    };
    const id = window.setInterval(check, 15000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    navigator.serviceWorker?.addEventListener("message", openTasks);
    check();
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      navigator.serviceWorker?.removeEventListener("message", openTasks);
    };
  }, []);
  return null;
}

export function ReminderSettings() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setSupported("Notification" in window && window.isSecureContext);
    if ("Notification" in window) setPermission(Notification.permission);
    try {
      setEnabled(localStorage.getItem(ALERTS_KEY) === "1");
    } catch {
      /* Optional browser preference. */
    }
  }, []);
  async function enable() {
    setBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        toast("Browser alerts weren’t enabled. In-app reminders still work.");
        return;
      }
      if ("serviceWorker" in navigator)
        await navigator.serviceWorker.register("/task-reminders-sw.js", { scope: WORKER_SCOPE });
      localStorage.setItem(ALERTS_KEY, "1");
      setEnabled(true);
      toast("Browser alerts enabled while Lalife is open.");
    } catch {
      toast("Browser alerts aren’t available here. In-app reminders still work.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="task-tools-disclosure">
      <summary>
        <Bell className="mr-2 inline size-4" />
        Reminders
      </summary>
      <p className="mt-3 text-sm text-muted">
        Add a date, start time, and reminder to any task. Lalife checks reminders while it is open.
        Closed-app alerts aren’t scheduled.
      </p>
      {!supported ? (
        <p className="mt-3 text-sm text-muted">
          In-app reminders are available. This browser doesn’t offer system alerts here.
        </p>
      ) : permission === "denied" ? (
        <p className="mt-3 text-sm text-muted">
          Browser alerts are blocked. You can change that in this site’s browser permissions.
        </p>
      ) : (
        <button
          type="button"
          disabled={busy}
          className="task-small-action mt-3"
          onClick={() => {
            if (enabled) {
              localStorage.setItem(ALERTS_KEY, "0");
              setEnabled(false);
            } else void enable();
          }}
        >
          {busy
            ? "Enabling alerts…"
            : enabled
              ? "Turn off browser alerts"
              : "Enable browser alerts"}
        </button>
      )}
    </details>
  );
}
