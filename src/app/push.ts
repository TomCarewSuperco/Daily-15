import { supabase } from "./cloud/client";
import { allReminders, REMINDER_LABELS } from "./data";
import { reminderBody } from "./anchor";
import { isNative } from "./native/platform";
import type { AppState } from "./types";

/*
 * Web push: reminders that reach a browser or home-screen web app when Quarter
 * is closed. The browser subscribes with the push service; the subscription
 * and the reminder schedule are saved to Supabase; the send-reminders function
 * sends whatever is due each minute. The iPhone app uses local notifications
 * instead (native/notifications.ts).
 */

const FLAG = "daily15:push";

export type PushStatus =
  | "unsupported" // no service workers or push in this browser, or the native app
  | "install" // iPhone or iPad Safari: web push only works from the Home Screen
  | "signed-out" // needs an account, since the server sends them
  | "denied" // notifications blocked in browser or phone settings
  | "off"
  | "on";

const isIOS = () => typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
const standalone = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export function pushSupported(): boolean {
  return !isNative && typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function flag(): boolean {
  try {
    return localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

function setFlag(on: boolean) {
  try {
    if (on) localStorage.setItem(FLAG, "1");
    else localStorage.removeItem(FLAG);
  } catch {
    /* private mode: the in-page reminders carry on */
  }
}

/** True when this device gets reminders from the server, so the in-page ones stand down. */
export function pushActive(): boolean {
  return pushSupported() && Notification.permission === "granted" && flag();
}

export function pushStatus(signedIn: boolean): PushStatus {
  if (isNative) return "unsupported";
  if (isIOS() && !standalone()) return "install";
  if (!pushSupported() || !supabase) return "unsupported";
  if (!signedIn) return "signed-out";
  if (Notification.permission === "denied") return "denied";
  return pushActive() ? "on" : "off";
}

/** Registers the service worker. Call once at start-up on the web. */
export function registerServiceWorker(): void {
  if (!pushSupported()) return;
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

function toBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
  const bin = atob((b64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** The enabled reminders with their wording, for the server to send. */
export function scheduleFor(state: AppState) {
  return allReminders(state.reminders)
    .filter((r) => r.enabled)
    .map((r) => ({
      type: r.type,
      time: r.time,
      ...(r.days ? { days: r.days } : {}),
      ...(r.weekday !== undefined ? { weekday: r.weekday } : {}),
      ...(r.monthDay !== undefined ? { monthDay: r.monthDay } : {}),
      title: REMINDER_LABELS[r.type],
      body: reminderBody(state, r),
    }));
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London";

async function save(userId: string, sub: PushSubscription, state: AppState): Promise<void> {
  const j = sub.toJSON();
  const { error } = await supabase!.from("push_subscriptions").upsert(
    { user_id: userId, endpoint: j.endpoint!, p256dh: j.keys!.p256dh, auth: j.keys!.auth, tz: timeZone(), schedule: scheduleFor(state), updated_at: new Date().toISOString() },
    { onConflict: "user_id,endpoint" },
  );
  if (error) throw new Error(error.message);
}

/** Asks permission, subscribes this device and saves it. Throws with a reason the person can act on. */
export async function enablePush(userId: string, state: AppState): Promise<void> {
  if (!supabase) throw new Error("Reminders need an account.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notifications are blocked. Allow them for Quarter in your browser or phone settings.");
  const { data: key, error } = await supabase.rpc("push_vapid_public_key");
  if (error || !key) throw new Error("Reminders aren't set up on the server yet. Try again in a minute.");
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key as string) }));
  await save(userId, sub, state);
  setFlag(true);
}

/** Keeps the server's copy of the schedule in step with the app. */
export async function syncPush(userId: string, state: AppState): Promise<void> {
  if (!pushActive() || !supabase) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) {
    setFlag(false);
    return;
  }
  await save(userId, sub, state);
}

/** Stops reminders on this device and removes it from the server. */
export async function disablePush(): Promise<void> {
  setFlag(false);
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  if (supabase) await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe().catch(() => {});
}

/** Sends a test notification to this account's devices. Returns how many were sent. */
export async function testPush(): Promise<number> {
  if (!supabase) return 0;
  const { data, error } = await supabase.functions.invoke("send-reminders", { body: { test: true } });
  if (error) throw new Error("Couldn't send a test. Try again in a minute.");
  return (data as { sent?: number })?.sent ?? 0;
}
