import { useEffect, useRef } from "react";
import { toast } from "../notify";
import { todayKey } from "../calc";
import { reminderBody } from "../anchor";
import type { AppState } from "../types";
import { scheduleReminders } from "../native/notifications";
import { allReminders, reminderDueOn } from "../data";
import { isNative } from "../native/platform";
import { useAuth } from "../cloud/AuthProvider";
import { pushActive, scheduleFor, syncPush } from "../push";

/**
 * Native: hands the schedule to the phone. Web with push turned on: keeps the
 * server's copy of the schedule up to date, and the server sends them. Web
 * without push: fires reminders while the page is open.
 */
export function useReminders(state: AppState) {
  const userId = useAuth().session?.user.id;
  const fired = useRef(new Set<string>());
  const latest = useRef(state);
  latest.current = state;

  // Native: hand the schedule to the phone whenever reminders change.
  const schedule = JSON.stringify([state.reminders, state.profile?.anchor ?? null]);
  useEffect(() => {
    if (isNative) scheduleReminders(allReminders(latest.current.reminders), (r) => reminderBody(latest.current, r)).catch(() => {});
  }, [schedule]);

  // Web push: the server sends from its copy of the schedule, so update it when reminders or their wording change.
  const pushSchedule = JSON.stringify(scheduleFor(state));
  useEffect(() => {
    if (isNative || !userId) return;
    const t = window.setTimeout(() => syncPush(userId, latest.current).catch(() => {}), 1500);
    return () => window.clearTimeout(t);
  }, [pushSchedule, userId]);

  useEffect(() => {
    if (isNative) return;
    const check = () => {
      // The server sends them on this device; don't double up.
      if (pushActive()) return;
      const s = latest.current;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const today = todayKey();
      for (const r of allReminders(s.reminders)) {
        if (!r.enabled || r.time !== hhmm) continue;
        if (!reminderDueOn(r, now)) continue;
        const key = `${r.type}:${today}`;
        if (fired.current.has(key)) continue;
        // Don't nag about something already done today.
        if (r.type === "workout" && s.routineLogs[today]?.finished) continue;
        if (r.type === "food" && s.foods.some((f) => f.date === today)) continue;
        if (r.type === "weigh-in" && s.weights.some((w) => w.date === today)) continue;
        if (r.type === "measure" && s.measurements.some((m) => m.date === today)) continue;
        if (r.type === "steps" && s.profile && (s.activity[today]?.steps ?? 0) >= s.profile.targets.steps) continue;
        fired.current.add(key);
        const body = reminderBody(s, r);
        if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.visibilityState !== "visible") {
          try {
            new Notification("Quarter", { body });
          } catch {
            toast(body);
          }
        } else toast(body);
      }
    };
    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, []);
}
