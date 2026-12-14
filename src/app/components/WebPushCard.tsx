import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { disablePush, enablePush, pushStatus, testPush, type PushStatus } from "../push";
import type { AppState } from "../types";

/** Turning reminders on for this browser or home-screen app, so they arrive when Quarter is closed. */
export function WebPushControls({ userId, state }: { userId?: string; state: AppState }) {
  const [status, setStatus] = useState<PushStatus>(() => pushStatus(!!userId));
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
      setStatus(pushStatus(!!userId));
    }
  };
  const note = "mt-2 text-xs text-muted-foreground";

  if (status === "on")
    return (
      <div className="mt-3 space-y-2">
        <p className="text-sm">Reminders are on for this device. They arrive even when Quarter is closed, and skip anything you've already done that day.</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" disabled={busy} onClick={() => run(async () => {
            const n = await testPush();
            if (n) toast.success("Test sent. It should arrive in a few seconds.");
            else toast.error("No devices to send to. Turn reminders off and on again.");
          })}>Send a test</Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(async () => { await disablePush(); toast.success("Reminders off for this device"); })}>Turn off</Button>
        </div>
      </div>
    );
  if (status === "off")
    return (
      <div className="mt-3">
        <Button size="sm" className="w-full" disabled={busy || !userId} onClick={() => run(async () => { await enablePush(userId!, state); toast.success("Reminders on for this device"); })}>
          Turn on reminders for this device
        </Button>
        <p className={note}>They'll arrive even when Quarter is closed. Turn them on for each phone or computer you use.</p>
      </div>
    );
  if (status === "install")
    return <p className={note}>On iPhone and iPad, reminders need Quarter on your Home Screen. In Safari, tap Share, then Add to Home Screen. Open Quarter from there and turn reminders on.</p>;
  if (status === "denied")
    return <p className={note}>Notifications are blocked for Quarter. Allow them in your browser or phone settings, then come back here.</p>;
  return <p className={note}>This browser can't receive reminders when Quarter is closed. They'll show while it's open.</p>;
}
