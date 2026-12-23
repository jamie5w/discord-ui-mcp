import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";

export interface CompareResult {
  width: number;
  height: number;
  sizeMatches: boolean;
  actualSize: { width: number; height: number };
  expectedSize: { width: number; height: number };
  mismatchedPixels: number;
  mismatchPercent: number;
  diffPng: Buffer;
}

/**
 * Compares two PNGs pixel by pixel. If the sizes differ, the overlapping
 * top-left region is compared and the difference in size is reported.
 * threshold: per-pixel colour tolerance (0-1, pixelmatch semantics). Default 0.1.
 */
export function comparePngs(actual: Buffer, expected: Buffer, threshold = 0.1): CompareResult {
  const a = PNG.sync.read(actual);
  const e = PNG.sync.read(expected);
  const width = Math.min(a.width, e.width);
  const height = Math.min(a.height, e.height);
  const crop = (img: PNG) => {
    if (img.width === width && img.height === height) return img.data;
    const out = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) img.data.copy(out, y * width * 4, y * img.width * 4, y * img.width * 4 + width * 4);
    return out;
  };
  const diff = new PNG({ width, height });
  const mismatched = pixelmatch(crop(a), crop(e), diff.data, width, height, { threshold, includeAA: false });
  return {
    width,
    height,
    sizeMatches: a.width === e.width && a.height === e.height,
    actualSize: { width: a.width, height: a.height },
    expectedSize: { width: e.width, height: e.height },
    mismatchedPixels: mismatched,
    mismatchPercent: width * height ? (mismatched / (width * height)) * 100 : 0,
    diffPng: PNG.sync.write(diff),
  };
}
