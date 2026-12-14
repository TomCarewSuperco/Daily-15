// Sends reminder notifications to web browsers and home-screen web apps.
//
// Called every minute by pg_cron with a secret header, it sends each
// subscription the reminders that have fallen due in that person's time zone,
// skipping anything already done today. A signed-in user can also POST
// { "test": true } with their own token to get a test notification.
//
// The VAPID keys are made here on first run and kept in Vault, so the private
// key never leaves the project. The public key is read by the app through
// the push_vapid_public_key() database function.
import { createClient } from "npm:@supabase/supabase-js@2";
import { b64urlEncode, sendPush, type Vapid } from "./webpush.ts";
import { dueReminders, type ScheduledReminder, type StateForReminders } from "./due.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// The push services contact this if something goes wrong. Apple requires a mailto: or https: address.
const SUBJECT = "https://daily-15-tomcarewsupercos-projects.vercel.app";

type Admin = ReturnType<typeof createClient>;
interface Sub { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; tz: string; schedule: ScheduledReminder[]; last_sent: Record<string, string> }

async function vapidKeys(admin: Admin): Promise<Vapid> {
  const { data } = await admin.rpc("push_config");
  const cfg = (data ?? {}) as { vapid_public?: string; vapid_private?: string };
  if (cfg.vapid_public && cfg.vapid_private) return { publicKey: cfg.vapid_public, privateKey: cfg.vapid_private, subject: SUBJECT };
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const publicKey = b64urlEncode(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
  const privateKey = (await crypto.subtle.exportKey("jwk", pair.privateKey)).d!;
  // If two runs race, the first stored pair wins; read back whatever is stored.
  await admin.rpc("push_set_vapid", { pub: publicKey, priv: privateKey });
  const again = ((await admin.rpc("push_config")).data ?? {}) as { vapid_public?: string; vapid_private?: string };
  return { publicKey: again.vapid_public!, privateKey: again.vapid_private!, subject: SUBJECT };
}

async function deliver(admin: Admin, vapid: Vapid, sub: Sub, message: { title: string; body: string; tag: string }): Promise<boolean> {
  try {
    const r = await sendPush({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, message, vapid);
    if (r.gone) await admin.from("push_subscriptions").delete().eq("id", sub.id);
    return r.status >= 200 && r.status < 300;
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: cfg } = await admin.rpc("push_config");
  const cronSecret = (cfg as { cron_secret?: string } | null)?.cron_secret;
  const fromCron = !!cronSecret && req.headers.get("x-cron-secret") === cronSecret;

  // A test notification for the signed-in user's own devices.
  if (!fromCron) {
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const { data: u } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    if (!u?.user) return Response.json({ error: "Not signed in" }, { status: 401, headers: cors });
    const vapid = await vapidKeys(admin);
    const { data: subs } = await admin.from("push_subscriptions").select("*").eq("user_id", u.user.id);
    let sent = 0;
    for (const s of (subs ?? []) as Sub[]) if (await deliver(admin, vapid, s, { title: "Quarter", body: "Reminders are on. They'll arrive here even when Quarter is closed.", tag: "test" })) sent++;
    return Response.json({ sent }, { headers: cors });
  }

  const vapid = await vapidKeys(admin);
  const { data: subs, error } = await admin.from("push_subscriptions").select("*");
  if (error) return Response.json({ error: "Couldn't read subscriptions" }, { status: 500, headers: cors });
  const now = new Date();

  // Work out what's due first; read app data only for people with something due.
  const pending = ((subs ?? []) as Sub[]).map((s) => ({ s, due: dueReminders(s.schedule ?? [], s.tz, now, s.last_sent ?? {}, null) })).filter((x) => x.due.due.length);
  const users = [...new Set(pending.map((x) => x.s.user_id))];
  const states = new Map<string, StateForReminders>();
  if (users.length) {
    const { data: rows } = await admin
      .from("user_state")
      .select("user_id, routineLogs:data->routineLogs, foods:data->foods, weights:data->weights, measurements:data->measurements, activity:data->activity, profile:data->profile")
      .in("user_id", users);
    for (const r of (rows ?? []) as (StateForReminders & { user_id: string })[]) states.set(r.user_id, r);
  }

  let sent = 0;
  for (const { s } of pending) {
    const { due, today } = dueReminders(s.schedule ?? [], s.tz, now, s.last_sent ?? {}, states.get(s.user_id) ?? null);
    if (!due.length) continue;
    const lastSent = { ...(s.last_sent ?? {}) };
    for (const r of due) {
      if (await deliver(admin, vapid, s, { title: r.title, body: r.body, tag: r.type })) sent++;
      // Marked as handled even if delivery failed, so a broken endpoint isn't retried every minute.
      lastSent[r.type] = today;
    }
    await admin.from("push_subscriptions").update({ last_sent: lastSent }).eq("id", s.id);
  }
  return Response.json({ checked: subs?.length ?? 0, sent }, { headers: cors });
});
