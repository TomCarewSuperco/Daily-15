import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { fileURLToPath, URL } from "node:url";
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";

// Label scanning reads text on the device. Its engine and English data are served from the app
// itself (public/ocr, copied from node_modules, not committed) so no photo or request leaves it.
function ocrAssets() {
  const files: [string, string][] = [
    ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
    ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract-core-lstm.wasm.js"],
    ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"],
    ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"],
    ["node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
  ];
  return {
    name: "ocr-assets",
    buildStart() {
      mkdirSync("public/ocr", { recursive: true });
      for (const [from, to] of files) {
        const dest = `public/ocr/${to}`;
        if (existsSync(from) && (!existsSync(dest) || statSync(dest).size !== statSync(from).size)) copyFileSync(from, dest);
      }
    },
  };
}

// The home-screen icon goes in the page itself. iOS fetches a linked icon separately, without the
// browser's sign-in, so a protected host (Vercel Deployment Protection) hands it a login page and
// the phone shows a grey letter. A 4 KB inline copy can't be blocked. The file stays for other uses.
function inlineTouchIcon() {
  return {
    name: "inline-touch-icon",
    transformIndexHtml(html: string) {
      const png = readFileSync("public/apple-touch-icon.png").toString("base64");
      return html.replace('href="./apple-touch-icon.png"', `href="data:image/png;base64,${png}"`);
    },
  };
}

// Commit and date shown in Profile, so it's clear which version is running.
function commit(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    return "local";
  }
}

// Relative base so the build runs from any folder or subpath on any static host.
export default defineConfig({
  base: "./",
  server: { host: "127.0.0.1", port: 8081 },
  plugins: [react(), ocrAssets(), inlineTouchIcon()],
  define: {
    __APP_BUILD__: JSON.stringify(`${process.env.npm_package_version ?? "0"} · ${commit()} · ${new Date().toISOString().slice(0, 10)}`),
  },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    rollupOptions: {
      output: {
        // Libraries change less often than the app, so they get their own cached files.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react";
          if (id.includes("@supabase")) return "supabase";
          if (id.includes("@radix-ui")) return "radix";
          return undefined;
        },
      },
    },
  },
});
