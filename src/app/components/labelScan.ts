import { cleanLabel } from "../labelImage";
import { labelWarnings, parseLabel, type ParsedLabel } from "../labelParse";

/*
 * Reads a photo of a nutrition label on the device. The recogniser and its English data are served
 * from the app (public/ocr) and loaded only when someone scans, so the photo never leaves the phone.
 */
export async function scanLabel(file: File, onProgress?: (stage: string) => void): Promise<ParsedLabel & { warnings: string[] }> {
  onProgress?.("Preparing the photo");
  const bitmap = await createImageBitmap(file);
  // About 2,000 pixels on the long side: enough for small print, quick to read.
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const clean = cleanLabel({ data: img.data, width: img.width, height: img.height });
  ctx.putImageData(new ImageData(new Uint8ClampedArray(clean.data), clean.width, clean.height), 0, 0);

  onProgress?.("Loading the label reader");
  const { createWorker } = await import("tesseract.js");
  const base = new URL("ocr/", document.baseURI).href;
  const worker = await createWorker("eng", 1, { workerPath: `${base}worker.min.js`, corePath: base, langPath: base, gzip: true, workerBlobURL: false });
  try {
    onProgress?.("Reading the label");
    let best: ParsedLabel | null = null;
    // Two layouts: columns first, then one block. Keep whichever finds more, with fewer problems.
    for (const psm of ["4", "6"]) {
      await worker.setParameters({ tessedit_pageseg_mode: psm as never, preserve_interword_spaces: "1" });
      const { data } = await worker.recognize(canvas);
      const p = parseLabel(data.text);
      if (!best || p.found > best.found || (p.found === best.found && labelWarnings(p).length < labelWarnings(best).length)) best = p;
      if (best.found >= 7 && !labelWarnings(best).length) break;
    }
    return { ...best!, warnings: labelWarnings(best!) };
  } finally {
    await worker.terminate();
  }
}
