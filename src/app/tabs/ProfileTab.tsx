import { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, Download, KeyRound, LogOut, RefreshCw, Trash2, Upload } from "lucide-react";
import { toast } from "../notify";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ACTIVITY_LABELS, GOAL_LABELS, latestWeight, startWeight, limitsFor, todayKey } from "../calc";
import { energyBalance, targetsFor } from "../energy";
import { REMINDER_LABELS, allReminders } from "../data";
import { Choice, Field, NumField, WeightField } from "../components/Field";
import { WebPushControls } from "../components/WebPushCard";
import { disablePush } from "../push";
import type { WeightUnit } from "../units";
import { Card, CardHeading } from "../components/Section";
import { useAuth } from "../cloud/AuthProvider";
import { supabase } from "../cloud/client";
import { NewPasswordForm } from "./Auth";
import { healthName } from "../native/health";
import { ANCHORS, anchorPhrase, reminderBody, withAnchor } from "../anchor";
import { PremiumGate } from "../premium/Paywall";
import { notificationPermission, requestNotificationPermission, scheduleReminders } from "../native/notifications";
import { isNative } from "../native/platform";
import { useHealthSync } from "../native/useHealthSync";
import { legalUrl } from "../legal";
import { PREGNANCY_MODE_ENABLED } from "../pregnancy";
import { PreviewBadge } from "../components/PregnancyCard";
import { clearStorage, emptyState, useDaily15 } from "../store";
import type { ActivityLevel, AppState, Experience, FocusGoal, Goal, Profile, Reminder, Targets } from "../types";

/** One card can stand for more than one stored goal: 'More plants' is fibre and fruit and veg together. */
const FOCUS: { value: FocusGoal; also?: FocusGoal[]; label: string; detail: string }[] = [
  { value: "cholesterol", label: "Lower cholesterol", detail: "Keep saturated fat under your daily limit, eat more fibre, swap to unsaturated fats." },
  { value: "fibre", also: ["fruit-veg"], label: "More plants", detail: "Fibre to 30 g a day from veg, fruit, beans, oats and wholegrains. Fruit and veg portions show the easy way there." },
  { value: "protein", label: "More protein", detail: "Hit your protein target, spread across meals." },
  { value: "sugar", label: "Less sugar", detail: "Keep total sugars under your daily limit." },
  { value: "salt", label: "Less salt", detail: "Keep salt under 6 g a day." },
  { value: "alcohol", label: "Less alcohol", detail: "Stay within 14 units a week, spread over several days." },
];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

export function ProfileTab() {
  const { state, update, replace, sync } = useDaily15();
  const { session } = useAuth();
  const userId = session?.user.id;
  const p = state.profile!;
  const weightUnit: WeightUnit = p.weightUnit ?? "kg";
  const [changingPassword, setChangingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const signOut = async () => {
    const saved = await sync.flush();
    if (!saved && !window.confirm("Some recent changes haven't saved to your account yet. Sign out anyway and lose them?")) return;
    // Stop this device getting the account's reminders once signed out.
    await disablePush().catch(() => {});
    await supabase?.auth.signOut();
    // Don't leave health data on a shared device.
    clearStorage(userId);
  };

  const deleteEverything = async () => {
    if (supabase && userId) {
      setDeleting(true);
      const { error } = await supabase.functions.invoke("delete-account", { method: "POST" });
      setDeleting(false);
      if (error) {
        toast.error("Couldn't delete your account. Check your connection and try again.");
        return;
      }
      clearStorage(userId);
      await supabase.auth.signOut();
      return;
    }
    clearStorage();
    replace(emptyState());
  };
  const fileInput = useRef<HTMLInputElement>(null);
  const [notifPerm, setNotifPerm] = useState<string>(isNative ? "unknown" : typeof Notification !== "undefined" ? Notification.permission : "unsupported");
  const health = useHealthSync();
  useEffect(() => {
    if (isNative) notificationPermission().then((p) => setNotifPerm(p === "prompt" ? "default" : p));
  }, []);

  const setProfile = (patch: Partial<Profile>) =>
    update((s) => {
      const next = { ...s.profile!, ...patch };
      const affectsTargets = ["age", "sex", "heightCm", "targetWeightKg", "activityLevel", "goal", "startWeightKg"].some((k) => k in patch);
      if (affectsTargets && !next.targetsCustomised) {
        const t = targetsFor(s, next);
        Object.assign(next, { targets: t.targets, calorieBasis: t.basis });
      }
      return { ...s, profile: next };
    });
  // The start is the first weigh-in, so editing it here changes that entry too.
  const setStart = (kg: number) => {
    setProfile({ startWeightKg: kg });
    update((s) => {
      const first = [...s.weights].sort((a, b) => a.date.localeCompare(b.date))[0];
      return first ? { ...s, weights: s.weights.map((w) => (w.id === first.id ? { ...w, kg } : w)) } : s;
    });
  };
  const energy = state.profile ? energyBalance(state) : null;
  const setTarget = (k: keyof Targets, v: number | "") =>
    update((s) => ({ ...s, profile: { ...s.profile!, targetsCustomised: true, targets: { ...s.profile!.targets, [k]: typeof v === "number" ? v : 0 } } }));
  const recalc = () => {
    update((s) => {
      const t = targetsFor(s);
      return { ...s, profile: { ...s.profile!, targetsCustomised: false, targets: t.targets, calorieBasis: t.basis } };
    });
    toast.success(energy?.status === "ready" ? "Targets recalculated from your measured burn and current weight" : "Targets recalculated from your current weight");
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daily15-export-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as Partial<AppState>;
      if (data.version !== 1 || !data.profile) throw new Error("bad file");
      replace({ ...emptyState(), ...Object.fromEntries(Object.entries(data).filter(([, v]) => v != null)), profile: data.profile } as AppState);
      toast.success("Data restored. Everything's back where you left it.");
    } catch {
      toast.error("That file isn't a Quarter export");
    }
  };

  const askNotifications = async () => {
    if (isNative) {
      const ok = await requestNotificationPermission();
      setNotifPerm(ok ? "granted" : "denied");
      if (ok) await scheduleReminders(allReminders(state.reminders), (r) => reminderBody(state, r));
      return;
    }
    if (typeof Notification === "undefined") return;
    setNotifPerm(await Notification.requestPermission());
  };

  return (
    <div className="space-y-4">
      <header className="pt-2">
        <h1 className="text-4xl">Profile</h1>
      </header>

      {session && (
        <Card>
          <CardHeading>Account</CardHeading>
          <p className="text-sm">{session.user.email}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            {sync.status === "offline" ? <CloudOff className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
            {sync.status === "saving" ? "Saving to your account" : sync.status === "offline" ? "Offline. Changes are kept on this device and will save when you reconnect." : "All changes saved to your account"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Progress photos stay on this device and aren't saved to your account.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setChangingPassword(true)}><KeyRound className="mr-1.5 h-4 w-4" />Password</Button>
            <Button variant="outline" onClick={signOut}><LogOut className="mr-1.5 h-4 w-4" />Sign out</Button>
          </div>
          <Dialog open={changingPassword} onOpenChange={setChangingPassword}>
            <DialogContent className="max-w-sm">
              <DialogHeader><DialogTitle>Change password</DialogTitle></DialogHeader>
              <NewPasswordForm onDone={() => setChangingPassword(false)} onCancel={() => setChangingPassword(false)} />
            </DialogContent>
          </Dialog>
        </Card>
      )}

      {PREGNANCY_MODE_ENABLED && (p.sex === "female" || p.lifeStage) && (
        <Card>
          <CardHeading>Pregnancy and breastfeeding<PreviewBadge /></CardHeading>
          <Choice
            columns={3}
            value={p.lifeStage?.kind ?? "none"}
            onChange={(v) => setProfile({ lifeStage: v === "none" ? undefined : { kind: v as "pregnant" | "breastfeeding", dueDate: v === "pregnant" ? p.lifeStage?.dueDate : undefined } })}
            options={[{ value: "none", label: "Neither" }, { value: "pregnant", label: "Pregnant" }, { value: "breastfeeding", label: "Breastfeeding" }]}
          />
          {p.lifeStage?.kind === "pregnant" && (
            <div className="mt-3">
              <Field label="Due date (optional)" hint="Used to show your week of pregnancy and the right supplement reminders.">
                <Input type="date" value={p.lifeStage.dueDate ?? ""} min={todayKey()} onChange={(e) => setProfile({ lifeStage: { kind: "pregnant", dueDate: e.target.value || undefined } })} />
              </Field>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            {p.lifeStage
              ? "Calorie targets, weight-loss advice and the usual weekly review are switched off. You'll see supplement reminders, caffeine tracking, warnings on foods usually avoided and NHS guidance instead."
              : "Switches off calorie targets and weight-loss advice, and shows NHS guidance, supplement reminders and caffeine tracking instead."}{" "}
            This mode is a preview and hasn't yet been reviewed by a midwife or dietitian.
          </p>
        </Card>
      )}

      <Card>
        <CardHeading>Personal details</CardHeading>
        <div className="space-y-3">
          <Field label="First name"><Input value={p.name} onChange={(e) => setProfile({ name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <NumField label="Age" value={p.age} onChange={(v) => typeof v === "number" && setProfile({ age: v })} suffix="yrs" />
            <NumField label="Height" value={p.heightCm} onChange={(v) => typeof v === "number" && setProfile({ heightCm: v })} suffix="cm" />
            <WeightField label="Starting weight" kg={startWeight(state) ?? p.startWeightKg} onChange={(v) => typeof v === "number" && setStart(v)} unit={weightUnit} />
            <WeightField label="Target weight" kg={p.targetWeightKg} onChange={(v) => typeof v === "number" && setProfile({ targetWeightKg: v })} unit={weightUnit} />
          </div>
          <Field label="Show weight in">
            <Choice columns={3} value={weightUnit} onChange={(v: WeightUnit) => setProfile({ weightUnit: v })} options={[{ value: "kg", label: "kg" }, { value: "st", label: "st and lb" }, { value: "lb", label: "lb" }]} />
          </Field>
          <Field label="Sex used for energy calculations">
            <Choice value={p.sex} onChange={(v) => setProfile({ sex: v })} options={[{ value: "female", label: "Female" }, { value: "male", label: "Male" }]} />
          </Field>
          <Field label="Fitness experience">
            <Choice columns={3} value={p.experience} onChange={(v: Experience) => setProfile({ experience: v })} options={[{ value: "beginner", label: "Beginner" }, { value: "intermediate", label: "Intermediate" }, { value: "advanced", label: "Advanced" }]} />
          </Field>
          <Field label="Day-to-day activity">
            <Select value={p.activityLevel} onValueChange={(v) => setProfile({ activityLevel: v as ActivityLevel })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((k) => <SelectItem key={k} value={k}>{ACTIVITY_LABELS[k]}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Primary goal" hint={p.lifeStage ? "Weight goals are off while you're pregnant or breastfeeding." : undefined}>
            <Select disabled={!!p.lifeStage} value={p.goal} onValueChange={(v) => setProfile({ goal: v as Goal })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(GOAL_LABELS) as Goal[]).map((k) => <SelectItem key={k} value={k}>{GOAL_LABELS[k]}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeading action={<Button variant="ghost" size="sm" className="h-8 text-xs" onClick={recalc}><RefreshCw className="mr-1 h-3 w-3" />Recalculate</Button>}>Daily targets</CardHeading>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Calories" value={p.targets.calories} onChange={(v) => setTarget("calories", v)} suffix="kcal" step={10} hint={p.lifeStage ? undefined : p.targetsCustomised ? "Set by hand" : p.calorieBasis === "measured" ? "Based on your data" : "Formula estimate"} />
          <NumField label="Protein" value={p.targets.proteinG} onChange={(v) => setTarget("proteinG", v)} suffix="g" />
          <NumField label="Carbohydrate" value={p.targets.carbsG} onChange={(v) => setTarget("carbsG", v)} suffix="g" />
          <NumField label="Fat" value={p.targets.fatG} onChange={(v) => setTarget("fatG", v)} suffix="g" />
          <NumField label="Fibre" value={p.targets.fibreG} onChange={(v) => setTarget("fibreG", v)} suffix="g" />
          <NumField label="Water" value={p.targets.waterMl} onChange={(v) => setTarget("waterMl", v)} suffix="ml" step={250} />
          <NumField label="Steps" value={p.targets.steps} onChange={(v) => setTarget("steps", v)} step={500} />
          <NumField label="Activity a week" value={p.targets.weeklyActivity ?? 150} onChange={(v) => setTarget("weeklyActivity", v)} suffix="min" step={10} hint="Vigorous minutes count double" />
          <NumField label="Saturated fat limit" value={limitsFor(p).satFatG} onChange={(v) => setTarget("satFatG", v)} suffix="g" />
          <NumField label="Sugars limit" value={limitsFor(p).sugarsG} onChange={(v) => setTarget("sugarsG", v)} suffix="g" />
          <NumField label="Salt limit" value={limitsFor(p).saltG} onChange={(v) => setTarget("saltG", v)} suffix="g" step={0.5} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {p.targetsCustomised ? "You've set these by hand, so changing your details won't overwrite them. " : "Suggested from your details and updated when they change. "}
          {energy?.status === "ready" && `Measured from your food log and weight trend, you burn about ${energy.used.toLocaleString("en-GB")} kcal a day (likely ${energy.low!.toLocaleString("en-GB")} to ${energy.high!.toLocaleString("en-GB")}). `}
          Calorie targets are estimates. Recalculate every {weightUnit === "kg" ? "five kilos" : weightUnit === "st" ? "stone" : "10 lb"} or so. Check targets with a GP or registered dietitian if you have a medical condition.
        </p>
      </Card>

      <Card>
        <CardHeading>Focus areas</CardHeading>
        <PremiumGate title="Focus areas" why="Premium lets the weekly review concentrate on cholesterol, salt, sugar, fibre and more, with tags in your diary.">
        <p className="mb-3 text-xs text-muted-foreground">
          Your main goal ({GOAL_LABELS[p.goal].toLowerCase()}) is set in Personal details and already shapes your targets and advice. Add any of these to make the weekly review and the daily Yesterday card concentrate on them. Leave them all off for a balanced review.
        </p>
        <div className="space-y-2">
          {FOCUS.map((f) => {
            const keys = [f.value, ...(f.also ?? [])];
            const on = keys.some((k) => (p.focus ?? []).includes(k));
            return (
              <button
                key={f.value}
                role="switch"
                aria-checked={on}
                onClick={() => setProfile({ focus: on ? (p.focus ?? []).filter((x) => !keys.includes(x)) : [...(p.focus ?? []).filter((x) => !keys.includes(x)), ...keys] })}
                className={`w-full rounded-xl border p-3 text-left transition-colors ${on ? "border-foreground bg-foreground text-background" : "bg-card"}`}
              >
                <div className="text-sm font-medium">{f.label}</div>
                <div className={`text-xs ${on ? "opacity-75" : "text-muted-foreground"}`}>{f.detail}</div>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          General guidance based on NHS advice, not a treatment plan. If you've been told you have high cholesterol, high blood pressure or another condition, follow your GP's or dietitian's advice.
        </p>
              </PremiumGate>
      </Card>

      <Card>
        <CardHeading>Reminders</CardHeading>
        <Field label="I'll do my 15…" hint={p.anchor ? `Your daily workout reminder says: '${anchorPhrase(p.anchor)}: your 15 is ready.'` : "Tie it to something you already do; the workout reminder moves to that time."}>
          <Select
            value={p.anchor?.id ?? ""}
            onValueChange={(v) => {
              if (v === "custom") return update((s) => withAnchor(s, { id: "custom", text: p.anchor?.text ?? "after walking the dog", time: p.anchor?.time ?? "07:30" }));
              const a = ANCHORS.find((x) => x.id === v);
              if (a) update((s) => withAnchor(s, a));
            }}
          >
            <SelectTrigger><SelectValue placeholder="Choose a moment" /></SelectTrigger>
            <SelectContent>
              {ANCHORS.map((a) => <SelectItem key={a.id} value={a.id}>{a.text.charAt(0).toUpperCase() + a.text.slice(1)}</SelectItem>)}
              <SelectItem value="custom">In my own words</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        {p.anchor?.id === "custom" && (
          <Input className="mt-2" maxLength={60} value={p.anchor.text} onChange={(e) => update((s) => withAnchor(s, { ...p.anchor!, text: e.target.value }))} aria-label="When you'll do your 15, in your own words" />
        )}
        <ul className="mt-3 divide-y">
          {allReminders(state.reminders).map((r) => {
            const set = (patch: Partial<Reminder>) => update((s) => ({ ...s, reminders: allReminders(s.reminders).map((x) => (x.type === r.type ? { ...x, ...patch } : x)) }));
            // Weigh-in: every day, three mornings, or one day a week.
            const freq = r.days ? (r.days.length === 7 ? "daily" : "three") : r.weekday !== undefined ? String(r.weekday) : "three";
            return (
              // Switch, name and time on one line; how often, where it applies, underneath the name.
              <li key={r.type} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1.5 py-2">
                <Switch checked={r.enabled} onCheckedChange={(v) => set({ enabled: v })} aria-label={`${REMINDER_LABELS[r.type]} reminder`} />
                <span className="text-sm">{REMINDER_LABELS[r.type]}</span>
                <Input type="time" className="h-8 w-[6.5rem] text-xs" value={r.time} onChange={(e) => set({ time: e.target.value })} aria-label={`${REMINDER_LABELS[r.type]} time`} />
                <div className="col-start-2 col-end-4 empty:hidden">
                {r.type === "weigh-in" ? (
                  <Select value={freq} onValueChange={(v) => set(v === "daily" ? { days: [0, 1, 2, 3, 4, 5, 6], weekday: undefined } : v === "three" ? { days: [1, 3, 5], weekday: undefined } : { days: undefined, weekday: Number(v) })}>
                    <SelectTrigger className="h-8 w-[9.5rem] text-xs" aria-label="How often"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Every day</SelectItem>
                      <SelectItem value="three">Mon, Wed, Fri</SelectItem>
                      {WEEKDAYS.map((d, k) => <SelectItem key={d} value={String(k)}>{`${d}s`}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : r.monthDay !== undefined ? (
                  <Select value={String(r.monthDay)} onValueChange={(v) => set({ monthDay: Number(v) })}>
                    <SelectTrigger className="h-8 w-[9.5rem] text-xs" aria-label="Day of the month"><SelectValue /></SelectTrigger>
                    <SelectContent>{Array.from({ length: 28 }, (_, k) => k + 1).map((d) => <SelectItem key={d} value={String(d)}>{`${ordinal(d)} of the month`}</SelectItem>)}</SelectContent>
                  </Select>
                ) : (
                  r.weekday !== undefined && (
                    <Select value={String(r.weekday)} onValueChange={(v) => set({ weekday: Number(v) })}>
                      <SelectTrigger className="h-8 w-[9.5rem] text-xs" aria-label="Which day"><SelectValue /></SelectTrigger>
                      <SelectContent>{WEEKDAYS.map((d, k) => <SelectItem key={d} value={String(k)}>{`${d}s`}</SelectItem>)}</SelectContent>
                    </Select>
                  )
                )}
                </div>
              </li>
            );
          })}
        </ul>
        {isNative ? (
          <>
            {notifPerm === "default" && (
              <Button variant="outline" size="sm" className="mt-2 w-full" onClick={askNotifications}>Allow notifications</Button>
            )}
            {notifPerm === "denied" && <p className="mt-2 text-xs text-muted-foreground">Notifications are off for Quarter. Turn them on in the iPhone's Settings app.</p>}
            <p className="mt-2 text-xs text-muted-foreground">Reminders arrive even when the app is closed.</p>
          </>
        ) : (
          <WebPushControls userId={userId} state={state} />
        )}
      </Card>

      <Card>
        <CardHeading>Integrations</CardHeading>
        {isNative && health.available ? (
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span>{healthName}</span>
              <span className="text-xs text-muted-foreground">{health.connected ? "Connected" : "Not connected"}</span>
            </div>
            {health.connected ? (
              <>
                <p className="text-xs text-muted-foreground">
                  Steps, distance, active energy, exercise minutes, weigh-ins and workouts sync when the app opens.
                  {health.lastSync ? ` Last synced ${new Date(health.lastSync).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.` : ""}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" disabled={health.syncing} onClick={health.sync}>{health.syncing ? "Syncing" : "Sync now"}</Button>
                  <Button variant="ghost" onClick={health.disconnect}>Disconnect</Button>
                </div>
                <Button variant="outline" className="w-full" disabled={health.syncing} onClick={health.importRides}>Import rides from the last 90 days</Button>
                <p className="text-xs text-muted-foreground">Rides come in with distance, time and calories, and indoor rides are marked as indoor. Climb and power aren't passed on, so add them by editing the ride.</p>
                <p className="text-xs text-muted-foreground">To change what Quarter can read, open the Health app, then your profile, then Apps.</p>
              </>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">Bring in steps, distance, exercise minutes and workouts from your iPhone and watch, and save weigh-ins to {healthName}.</p>
                <Button className="w-full" onClick={health.connect}>Connect {healthName}</Button>
              </>
            )}
          </div>
        ) : (
          <>
            <ul className="divide-y text-sm">
              {["Apple Health", "Android Health Connect", "Smartwatches and fitness trackers"].map((n) => (
                <li key={n} className="flex items-center justify-between py-2">
                  <span>{n}</span>
                  <span className="text-xs text-muted-foreground">{isNative ? "Unavailable" : "In the app"}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">In the browser, enter steps and active minutes from your phone or watch on the Home or Progress tab.</p>
          </>
        )}
      </Card>

      <Card>
        <CardHeading>Your data</CardHeading>
        <p className="mb-3 text-xs text-muted-foreground">
          {session
            ? "Your data is saved to your account. Export a copy at any time."
            : "Everything is stored on this device only. Export regularly as a backup or to move to another device. Clearing browser data deletes it."}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={exportData}><Download className="mr-1.5 h-4 w-4" />Export</Button>
          <Button variant="outline" onClick={() => fileInput.current?.click()}><Upload className="mr-1.5 h-4 w-4" />Restore</Button>
        </div>
        <input ref={fileInput} type="file" accept="application/json" className="hidden" onChange={(e) => { importData(e.target.files?.[0]); e.target.value = ""; }} />
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" className="mt-2 w-full text-destructive hover:text-destructive"><Trash2 className="mr-1.5 h-4 w-4" />{session ? "Delete my account and data" : "Delete all my data"}</Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="max-w-sm">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete everything?</AlertDialogTitle>
              <AlertDialogDescription>
                {session
                  ? "This permanently deletes your account and everything in it: profile, workouts, food diary, weigh-ins and photos. It can't be undone. Export first if you want a copy."
                  : "This removes your profile, workouts, food diary, weigh-ins and photos from this device. It can't be undone. Export first if you want a copy."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deleting}
                onClick={deleteEverything}
              >
                {deleting ? "Deleting" : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Card>

      <p className="flex gap-4 px-1 text-sm">
        <a className="underline" href={legalUrl("privacy")} target="_blank" rel="noreferrer">Privacy policy</a>
        <a className="underline" href={legalUrl("support")} target="_blank" rel="noreferrer">Support</a>
      </p>
      <p className="px-1 text-[11px] text-muted-foreground">Version {__APP_BUILD__}</p>
      <p className="px-1 pb-2 text-[11px] leading-relaxed text-muted-foreground">
        Quarter offers general fitness information, not medical advice. Calorie, nutrition and exercise figures are estimates. Speak to a GP before starting a new exercise or diet plan if you have a health condition, are pregnant or are returning from injury.
      </p>
    </div>
  );
}
