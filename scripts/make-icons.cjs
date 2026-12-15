/*
 * App icons: the smile (the quarter swung to the bottom, with two eyes) on electric blue.
 * Run: node scripts/make-icons.cjs. Writes public/icon*.png, apple-touch-icon.png, favicon-32.png,
 * icon.svg and the iOS AppIcon. Full-bleed squares with no transparency, as iOS requires.
 */
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");

const BLUE = "#1F48FF", RED = "#FF4A1C";
// The smile in a 100 x 100 box, as on the 'That's your 15' screen: a faint ring, the red quarter
// swung to the bottom (4:30 to 7:30) with round ends, and two white eyes.
const smile = `<circle cx="50" cy="50" r="38" fill="none" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="14"/>`
  + `<path d="M 76.87 76.87 A 38 38 0 0 1 23.13 76.87" fill="none" stroke="${RED}" stroke-width="14" stroke-linecap="round"/>`
  + `<circle cx="39" cy="40" r="6" fill="#FFFFFF"/><circle cx="61" cy="40" r="6" fill="#FFFFFF"/>`;
const svg = (scale, rx = 0) => {
  const t = (100 - 100 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${rx}" fill="${BLUE}"/><g transform="translate(${t} ${t}) scale(${scale})">${smile}</g></svg>`;
};

const OUT = [
  ["public/icon-192.png", 192, 0.68],
  ["public/icon-512.png", 512, 0.68],
  ["public/icon-maskable-512.png", 512, 0.54],
  ["public/apple-touch-icon.png", 180, 0.68],
  ["public/favicon-32.png", 32, 0.92],
  ["ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", 1024, 0.68],
];

(async () => {
  fs.writeFileSync("public/icon.svg", svg(0.68, 22));
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [file, size, scale] of OUT) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0">${svg(scale).replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: file, omitBackground: false });
  }
  await b.close();
  // Drop the alpha channel: App Store icons must be opaque.
  execFileSync("python3", ["-c", `import sys\nfrom PIL import Image\nfor f in sys.argv[1:]:\n    Image.open(f).convert("RGB").save(f)`, ...OUT.map(([f]) => f)]);
})();
