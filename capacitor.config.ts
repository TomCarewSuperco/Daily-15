import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // Permanent once the app is submitted to the App Store. Must match the App ID in the Apple Developer account.
  appId: "com.carewtechnologies.daily15",
  appName: "Quarter",
  webDir: "dist",
  ios: {
    contentInset: "never",
    backgroundColor: "#F3F5FE",
    scheme: "DAILY 15",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: "#1F48FF",
      showSpinner: false,
    },
    LocalNotifications: {
      iconColor: "#FF4A1C",
    },
  },
};

export default config;
