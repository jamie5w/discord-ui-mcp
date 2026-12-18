/**
 * Compares two PNGs pixel by pixel, e.g. a render against a screenshot of the Discord client.
 * Usage: npm run compare -- <actual.png> <expected.png> [diff.png] [threshold 0-1, default 0.1]
 */
import { readFile, writeFile } from "node:fs/promises";
import { comparePngs } from "../src/compare.js";

const [actual, expected, diff, threshold] = process.argv.slice(2);
if (!actual || !expected) {
  console.error("Usage: npm run compare -- <actual.png> <expected.png> [diff.png] [threshold]");
  process.exit(1);
}
const r = comparePngs(await readFile(actual), await readFile(expected), threshold ? Number(threshold) : undefined);
console.log(`Differing pixels: ${r.mismatchedPixels} of ${r.width * r.height} (${r.mismatchPercent.toFixed(3)}%).`);
console.log(
  r.sizeMatches
    ? `Both images are ${r.width}x${r.height}.`
    : `Sizes differ: actual ${r.actualSize.width}x${r.actualSize.height}, expected ${r.expectedSize.width}x${r.expectedSize.height}; compared the overlapping ${r.width}x${r.height}.`,
);
if (diff) {
  await writeFile(diff, r.diffPng);
  console.log(`Diff (differences in red) saved to ${diff}`);
}
