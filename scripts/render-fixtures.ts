/**
 * Renders every fixture in test/fixtures to PNG (and HTML) for visual checks.
 *
 * Usage: npx tsx scripts/render-fixtures.ts <outDir> [theme] [width] [name-filter...]
 */
import { readdir, writeFile, mkdir } from "node:fs/promises";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { renderMessages, renderModal } from "../src/render/index.js";
import { closeBrowser } from "../src/render/browser.js";
import type { ThemeInput } from "../src/themes.js";
import { FIXTURE_DIR, loadFixture, loadModalFixture } from "../test/load-fixture.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [outDir = join(root, "out"), theme = "ash", width = "1264", ...filters] = process.argv.slice(2);

await mkdir(outDir, { recursive: true });
const files = (await readdir(FIXTURE_DIR)).filter((f) => f.endsWith(".json") && (!filters.length || filters.some((x) => f.includes(x)))).sort();
try {
  for (const file of files) {
    const { input, context } = await loadFixture(file);
    const t0 = Date.now();
    const res = await renderMessages([input], {
      theme: theme as ThemeInput,
      width: Number(width),
      locale: "en-GB",
      time_zone: "UTC",
      now: "2026-12-17T12:00:00Z",
      context,
    });
    const name = basename(file, ".json");
    await writeFile(join(outDir, `${name}.png`), res.png);
    await writeFile(join(outDir, `${name}.html`), res.html.replace(/url\(data:font\/woff2;base64,[^)]+\)/g, "url(font)"));
    console.log(`${name}: ${res.width}x${res.height} in ${Date.now() - t0}ms${res.warnings.length ? "\n  " + res.warnings.join("\n  ") : ""}`);
  }
  // Modal fixtures, as modal-<name>.png.
  const modals = (await readdir(join(FIXTURE_DIR, "modals"))).filter((f) => f.endsWith(".json") && (!filters.length || filters.some((x) => `modal-${f}`.includes(x)))).sort();
  for (const file of modals) {
    const m = await loadModalFixture(file);
    const res = await renderModal(m.modal, { ...m.options, theme: theme as ThemeInput, context: m.context });
    const name = `modal-${basename(file, ".json")}`;
    await writeFile(join(outDir, `${name}.png`), res.png);
    await writeFile(join(outDir, `${name}.html`), res.html.replace(/url\(data:font\/woff2;base64,[^)]+\)/g, "url(font)"));
    console.log(`${name}: ${res.width}x${res.height}${res.warnings.length ? "\n  " + res.warnings.join("\n  ") : ""}`);
  }
} finally {
  await closeBrowser();
}
