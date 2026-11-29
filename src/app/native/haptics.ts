import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

/**
 * One light haptic tick, as when the smile lands. Uses the iPhone's Taptic Engine
 * in the app; on the web, a short vibration where the browser allows it (Android).
 */
export async function tick(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) await Haptics.impact({ style: ImpactStyle.Light });
    else navigator.vibrate?.(12);
  } catch {
    /* no haptics on this device */
  }
}
