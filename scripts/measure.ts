/**
 * Prints the position and size of elements in a rendered fixture, relative to its message <li>,
 * for comparing with measurements taken from the Discord client.
 *
 * Usage: npx tsx scripts/measure.ts <fixture-name> <selector> [selector...]
 * STYLES=display,lineHeight also prints those computed styles for each element.
 */
import { buildHtml } from "../src/render/index.js";
import { getBrowser, closeBrowser } from "../src/render/browser.js";
import { loadFixture } from "../test/load-fixture.js";

const [name, ...selectors] = process.argv.slice(2);
const { input, context } = await loadFixture(name);
if (process.env.GROUPED === "1") input.grouped = true;
const { html } = await buildHtml([input], {
  theme: (process.env.THEME ?? "ash") as never, width: 1264, locale: "en-GB", time_zone: "UTC", now: "2026-12-17T12:00:00Z", context,
});
const browser = await getBrowser();
const page = await browser.newPage({ viewport: { width: 1264, height: 800 } });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate("document.fonts.ready");
await page.evaluate("window.__layout && window.__layout()");
const out = await page.evaluate(`(() => {
  const sels = ${JSON.stringify(selectors)};
  const styles = ${JSON.stringify((process.env.STYLES ?? "").split(",").filter(Boolean))};
  const li = document.querySelector(".messages > li");
  const R = li.getBoundingClientRect();
  const r1 = (n) => Math.round(n * 10) / 10;
  const lines = ["li " + r1(R.width) + "x" + r1(R.height)];
  for (const s of sels) {
    document.querySelectorAll(s).forEach((el, i) => {
      const r = el.getBoundingClientRect();
      lines.push(s + "[" + i + "] [" + r1(r.x - R.x) + "," + r1(r.y - R.y) + " " + r1(r.width) + "x" + r1(r.height) + "] " + (el.textContent || "").trim().slice(0, 30));
      if (styles.length) lines.push("    " + styles.map((p) => p + ":" + getComputedStyle(el)[p]).join(" "));
    });
  }
  return lines.join("\\n");
})()`);
console.log(out);
await page.close();
await closeBrowser();
