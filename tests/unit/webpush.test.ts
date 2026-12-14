import { test } from "node:test";
import assert from "node:assert/strict";
import { createECDH, createPublicKey, randomBytes, verify } from "node:crypto";
import { b64urlDecode, b64urlEncode, encrypt, vapidHeader } from "../../supabase/functions/send-reminders/webpush";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ece = require("http_ece");
const webpush = require("web-push");

test("web push payloads decrypt with the reference library", async () => {
  const ua = createECDH("prime256v1");
  ua.generateKeys();
  const auth = randomBytes(16);
  const sub = { endpoint: "https://push.example/abc", keys: { p256dh: b64urlEncode(ua.getPublicKey()), auth: b64urlEncode(auth) } };
  const message = JSON.stringify({ title: "Quarter", body: "Your 15 is ready." });
  const body = await encrypt(sub, new TextEncoder().encode(message));
  const plain = ece.decrypt(Buffer.from(body), { version: "aes128gcm", privateKey: ua, authSecret: auth });
  assert.equal(plain.toString(), message);
});

test("VAPID header is a valid ES256 token for the push service origin", async () => {
  const keys = webpush.generateVAPIDKeys();
  const h = await vapidHeader("https://fcm.googleapis.com/fcm/send/xyz", { publicKey: keys.publicKey, privateKey: keys.privateKey, subject: "mailto:support@example.com" }, 1_000_000);
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h)!;
  assert.ok(m);
  assert.equal(m[4], keys.publicKey);
  const claims = JSON.parse(Buffer.from(b64urlDecode(m[2])).toString());
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.exp, 1_000_000 + 12 * 3600);
  const pub = b64urlDecode(keys.publicKey);
  const key = createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33)) }, format: "jwk" });
  assert.ok(verify("sha256", Buffer.from(`${m[1]}.${m[2]}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(b64urlDecode(m[3]))));
});

test("reminders fall due in the person's own time zone, once a day, and not when already done", async () => {
  const { dueReminders } = await import("../../supabase/functions/send-reminders/due");
  const food = { type: "food" as const, time: "20:00", title: "Food logging", body: "Log today's food." };
  const weigh = { type: "weigh-in" as const, time: "07:00", days: [1, 3, 5], title: "Weigh-in", body: "Weigh-in." };
  // 14 December 2026 is a Monday. 20:05 in London is 20:05 UTC in winter.
  const at = new Date("2026-12-14T20:05:00Z");
  assert.deepEqual(dueReminders([food], "Europe/London", at, {}, null).due.map((r) => r.type), ["food"]);
  assert.equal(dueReminders([food], "Europe/London", at, { food: "2026-12-14" }, null).due.length, 0, "already sent today");
  assert.equal(dueReminders([food], "Europe/London", at, {}, { foods: [{ date: "2026-12-14" }] }).due.length, 0, "already logged");
  assert.equal(dueReminders([food], "Europe/London", new Date("2026-12-14T20:45:00Z"), {}, null).due.length, 0, "too late");
  assert.equal(dueReminders([food], "America/New_York", at, {}, null).due.length, 0, "15:05 in New York");
  assert.equal(dueReminders([weigh], "Europe/London", new Date("2026-12-14T07:00:00Z"), {}, null).due.length, 1, "Monday");
  assert.equal(dueReminders([weigh], "Europe/London", new Date("2026-12-15T07:00:00Z"), {}, null).due.length, 0, "Tuesday");
});
