/*
 * Cleans a photo of a nutrition label before text recognition: greyscale, black and white at a
 * threshold chosen from the photo itself (Otsu's method), and ruled table lines removed, because
 * the borders round each cell are the main thing that confuses recognition on UK labels.
 * Works on raw RGBA pixels so it runs the same in the browser (canvas) and in tests.
 */
export interface Pixels {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

export function cleanLabel(img: Pixels): Pixels {
  const { width: w, height: h, data } = img;
  const grey = new Uint8Array(w * h);
  const hist = new Array(256).fill(0);
  for (let i = 0; i < w * h; i++) {
    const g = Math.round(0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);
    grey[i] = g;
    hist[g]++;
  }
  // Otsu's threshold.
  const total = w * h;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = 0, threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  const dark = new Uint8Array(w * h);
  let darkCount = 0;
  for (let i = 0; i < w * h; i++) if (grey[i] <= threshold) {
    dark[i] = 1;
    darkCount++;
  }
  // White text on a dark panel: flip so text is dark.
  if (darkCount > total / 2) for (let i = 0; i < w * h; i++) dark[i] = dark[i] ? 0 : 1;

  // Ruled lines: dark runs much longer than any letter. Tolerates a slight tilt by allowing one-pixel steps.
  const longRun = Math.max(40, Math.round(Math.min(w, h) * 0.08));
  const erase = new Uint8Array(w * h);
  const scan = (len: number, lines: number, at: (line: number, k: number) => number) => {
    for (let line = 0; line < lines; line++) {
      let start = -1;
      for (let k = 0; k <= len; k++) {
        const on = k < len && (dark[at(line, k)] || (line > 0 && dark[at(line - 1, k)]) || (line < lines - 1 && dark[at(line + 1, k)]));
        if (on && start < 0) start = k;
        if (!on && start >= 0) {
          if (k - start >= longRun) for (let j = start; j < k; j++) if (dark[at(line, j)]) erase[at(line, j)] = 1;
          start = -1;
        }
      }
    }
  };
  scan(w, h, (y, x) => y * w + x);
  scan(h, w, (x, y) => y * w + x);

  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = dark[i] && !erase[i] ? 0 : 255;
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v;
    out[i * 4 + 3] = 255;
  }
  return { data: out, width: w, height: h };
}
