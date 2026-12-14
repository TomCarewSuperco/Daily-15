/*
 * Which reminders are due for one subscription right now. The app sends its
 * enabled reminders, with their wording, as a schedule; this decides the
 * timing in the person's own time zone and skips anything already done today.
 */

export interface ScheduledReminder {
  type: "workout" | "food" | "steps" | "water" | "weigh-in" | "weekly-review" | "measure";
  /** Local time, HH:MM. */
  time: string;
  /** Days of the week, 0 Sunday to 6 Saturday. */
  days?: number[];
  weekday?: number;
  monthDay?: number;
  title: string;
  body: string;
}

/** The parts of the synced app data needed to tell whether today's task is done. */
export interface StateForReminders {
  routineLogs?: Record<string, { finished?: boolean }>;
  foods?: { date: string }[];
  weights?: { date: string }[];
  measurements?: { date: string }[];
  activity?: Record<string, { steps?: number }>;
  profile?: { targets?: { steps?: number } };
}

/** How long after its time a reminder can still go out, if a run was missed. */
export const LATE_MINUTES = 30;

/** Local date (YYYY-MM-DD), minutes after midnight, weekday and day of month in a time zone. */
export function localNow(now: Date, timeZone: string): { date: string; minutes: number; weekday: number; monthDay: number } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(now);
  }
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { date: `${get("year")}-${get("month")}-${get("day")}`, minutes: Number(get("hour")) * 60 + Number(get("minute")), weekday, monthDay: Number(get("day")) };
}

function doneToday(r: ScheduledReminder, s: StateForReminders | null, today: string): boolean {
  if (!s) return false;
  switch (r.type) {
    case "workout": return !!s.routineLogs?.[today]?.finished;
    case "food": return !!s.foods?.some((f) => f.date === today);
    case "weigh-in": return !!s.weights?.some((w) => w.date === today);
    case "measure": return !!s.measurements?.some((m) => m.date === today);
    case "steps": {
      const target = s.profile?.targets?.steps;
      return !!target && (s.activity?.[today]?.steps ?? 0) >= target;
    }
    default: return false;
  }
}

/**
 * Reminders to send now. `lastSent` maps a reminder type to the local date it last
 * went out, so each goes at most once a day even if runs overlap.
 */
export function dueReminders(schedule: ScheduledReminder[], timeZone: string, now: Date, lastSent: Record<string, string>, state: StateForReminders | null): { due: ScheduledReminder[]; today: string } {
  const t = localNow(now, timeZone);
  const due = schedule.filter((r) => {
    const [h, m] = r.time.split(":").map(Number);
    const at = h * 60 + m;
    if (!(t.minutes >= at && t.minutes - at < LATE_MINUTES)) return false;
    if (r.monthDay !== undefined ? t.monthDay !== r.monthDay : r.days ? !r.days.includes(t.weekday) : r.weekday !== undefined && t.weekday !== r.weekday) return false;
    if (lastSent[r.type] === t.date) return false;
    return !doneToday(r, state, t.date);
  });
  return { due, today: t.date };
}
