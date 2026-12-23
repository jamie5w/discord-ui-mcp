/**
 * Modal layout against the Discord client.
 *
 * Every expected rectangle was measured from the Discord web client (visual refresh, Ash,
 * December 2026) by opening the fixtures in test/fixtures/modals with scripts/interactions.mjs.
 * Rectangles are [x, y, width, height] relative to the modal box (its 1px border included).
 *
 * The renderer always shows a modal whole, as Discord does when it fits the window. In Discord,
 * 01, 03 and 04 were taller than the window and scrolled; a scrolling body gets 12px of padding
 * above and below and a 1px divider under the header (measured), so their body rectangles are
 * Discord's minus 13px. 02 and 05 did not scroll and are used as measured.
 */
import { describe, it, expect, afterAll } from "vitest";
import { buildModalHtml } from "../src/render/index.js";
import { getBrowser, closeBrowser } from "../src/render/browser.js";
import { loadFontCss } from "../src/fonts.js";
import { loadModalFixture } from "./load-fixture.js";
import type { ModalPayload } from "../src/types.js";
import type { ModalOptions } from "../src/render/modal.js";

type Rect = [number, number, number, number];
interface Case {
  name: string;
  fixture?: string;
  modal?: ModalPayload;
  options?: ModalOptions;
  box?: [number, number];
  expect: [selector: string, index: number, rect: Rect][];
}

const lines = (n: number) => Array.from({ length: n }, (_, i) => `Line ${i + 1}`).join("\n");
const paragraph = (value: string): ModalPayload => ({
  custom_id: "p",
  title: "Paragraph",
  components: [{ type: 18, label: "Text", component: { type: 4, custom_id: "t", style: 2, value } }],
});

const CASES: Case[] = [
  {
    name: "06-color-picker",
    fixture: "06-color-picker",
    box: [480, 556],
    expect: [
      [".m-components > *", 0, [25, 159, 430, 96]],
      [".m-components > *", 1, [25, 279, 430, 96]],
      [".m-components > *", 2, [25, 399, 430, 68]],
      [".m-color", 0, [25, 215, 430, 40]],
      [".m-color", 1, [25, 335, 430, 40]],
      [".m-color", 2, [25, 427, 430, 40]],
      [".m-swatch", 0, [38, 225, 20, 20]],
      [".m-swatch", 1, [38, 345, 20, 20]],
      [".m-color-value", 0, [66, 225, 348, 20]],
      [".m-color-value", 2, [66, 437, 324, 20]],
      [".m-color-clear svg", 0, [398, 439, 16, 16]],
      [".m-color-chevron svg", 0, [424, 225, 20, 20]],
      [".m-color-chevron svg", 2, [424, 437, 20, 20]],
    ],
  },
  {
    name: "01-text-inputs",
    fixture: "01-text-inputs",
    expect: [
      [".m-header", 0, [1, 9, 478, 56]],
      [".m-title", 0, [61, 25, 358, 32]],
      [".m-app-icon", 0, [25, 30, 24, 24]],
      [".m-close", 0, [431, 9, 40, 40]],
      [".m-warning", 0, [25, 81, 430, 62]],
      [".m-text", 0, [25, 159, 430, 44]],
      [".m-components > *", 1, [25, 227, 430, 100]],
      [".m-input-wrap", 0, [25, 287, 430, 40]],
      [".m-input-wrap", 1, [25, 379, 430, 90]],
      [".m-input-wrap", 2, [25, 553, 430, 40]],
      [".m-input-wrap", 3, [25, 645, 430, 90]],
    ],
  },
  {
    name: "01-text-inputs with errors",
    fixture: "01-text-inputs",
    options: { errors: { summary: "", steps: "" } },
    expect: [
      [".m-label", 0, [25, 231, 430, 21]],
      [".m-error", 0, [90.8, 234, 121.6, 16]],
      [".m-label", 1, [25, 352, 430, 21]],
      [".m-error", 1, [156.5, 355, 121.6, 16]],
    ],
  },
  {
    name: "02-selects",
    fixture: "02-selects",
    box: [480, 756],
    expect: [
      [".m-header", 0, [1, 9, 478, 56]],
      [".m-title", 0, [61, 25, 358, 32]],
      [".m-app-icon", 0, [25, 30, 24, 24]],
      [".m-close", 0, [431, 9, 40, 40]],
      [".m-warning", 0, [25, 81, 430, 62]],
      [".m-components", 0, [25, 159, 430, 508]],
      [".m-label", 0, [25, 159, 430, 20]],
      [".m-description", 0, [25, 187, 430, 20]],
      [".select", 0, [25, 215, 430, 50]],
      [".select .tag", 0, [38, 224, 91.4, 32]],
      [".select", 1, [25, 317, 430, 40]],
      [".select", 2, [25, 409, 430, 40]],
      [".select", 3, [25, 501, 430, 42]],
      [".value-icon", 0, [38, 510, 24, 24]],
      [".select .clear", 0, [408, 514, 16, 16]],
      [".select", 4, [25, 623, 430, 44]],
      [".m-footer", 0, [1, 675, 478, 64]],
      [".m-btn", 0, [25, 691, 211, 40]],
      [".m-btn", 1, [244, 691, 211, 40]],
    ],
  },
  {
    name: "03-choices",
    fixture: "03-choices",
    expect: [
      [".m-text h2", 0, [25, 159, 430, 27.5]],
      [".m-label", 0, [25, 240.5, 430, 20]],
      [".m-option", 0, [25, 276.5, 430, 42]],
      [".m-option", 1, [25, 334.5, 430, 20]],
      [".m-option", 2, [25, 370.5, 430, 20]],
      [".m-radio", 0, [25, 276.5, 20, 20]],
      [".m-option-label", 0, [57, 275.5, 48.5, 21]],
      [".m-option-desc", 0, [57, 300.5, 398, 18]],
      [".m-option", 3, [25, 482.5, 430, 20]],
      [".m-option", 4, [25, 518.5, 430, 42]],
      [".m-check", 0, [25, 482.5, 20, 20]],
      [".m-option", 5, [25, 588.5, 430, 20]],
      [".m-label", 2, [25, 632.5, 430, 20]],
      [".m-upload", 0, [25, 688.5, 430, 122]],
      [".m-upload-text", 0, [155, 741.5, 170, 20]],
      [".m-upload-hint", 0, [155.3, 769.5, 169.3, 16]],
    ],
  },
  {
    name: "04-variants",
    fixture: "04-variants",
    expect: [
      [".m-header", 0, [1, 9, 478, 88]],
      [".m-title", 0, [61, 25, 358, 64]],
      [".m-app-icon", 0, [25, 62, 24, 24]],
      [".m-close", 0, [431, 9, 40, 40]],
      [".m-components > *", 0, [25, 191, 430, 72]],
      [".m-label", 0, [25, 195, 430, 20]],
      [".m-input-wrap", 0, [25, 223, 430, 40]],
      [".select", 0, [25, 315, 430, 40]],
      [".select .option img", 0, [38, 324, 22, 22]],
      [".option-label", 0, [68, 325, 33.8, 20]],
      [".select", 1, [25, 407, 430, 42]],
      [".value-icon", 0, [38, 416, 24, 24]],
      [".select", 2, [25, 501, 430, 40]],
      [".select .placeholder", 0, [38, 513, 382, 16]],
      [".m-upload", 0, [25, 593, 430, 122]],
      [".m-upload-text", 0, [158.6, 646, 162.7, 20]],
      [".m-upload-hint", 0, [172.6, 674, 134.8, 16]],
    ],
  },
  {
    name: "05-checks",
    fixture: "05-checks",
    box: [480, 740.5],
    expect: [
      [".m-text h1", 0, [25, 159, 430, 33]],
      [".m-components > *", 1, [25, 246, 430, 72]],
      [".m-label", 0, [25, 250, 430, 20]],
      [".m-input-wrap", 0, [25, 278, 430, 40]],
      [".m-label", 1, [25, 342, 430, 20]],
      [".m-input-wrap", 1, [25, 398, 430, 90]],
      [".select", 0, [25, 540, 430, 45.5]],
      [".pill-item", 0, [32, 545, 181.6, 30]],
      [".pills-input", 0, [223.6, 546.5, 56.1, 32]],
      [".m-option", 0, [25, 609.5, 430, 42]],
      [".m-option-label", 0, [57, 608.5, 67.8, 21]],
      [".m-option-desc", 0, [57, 633.5, 398, 18]],
    ],
  },
  // Paragraph inputs grow with their text (measured by typing 4, 6 and 12 lines in Discord).
  { name: "paragraph, 4 lines", modal: paragraph(lines(4)), expect: [[".m-input-wrap", 0, [25, 187, 430, 111]]] },
  { name: "paragraph, 6 lines", modal: paragraph(lines(6)), expect: [[".m-input-wrap", 0, [25, 187, 430, 153]]] },
  { name: "paragraph, 12 lines", modal: paragraph(lines(12)), expect: [[".m-input-wrap", 0, [25, 187, 430, 279]]] },
];

const fontsMissing = !!(await loadFontCss()).warning;

afterAll(() => closeBrowser());

describe.skipIf(fontsMissing)("modal layout matches the Discord client", () => {
  for (const c of CASES) {
    it(c.name, { timeout: 60000 }, async () => {
      const f = c.fixture ? await loadModalFixture(c.fixture) : undefined;
      const modal = f?.modal ?? c.modal!;
      const { html } = await buildModalHtml(modal, {
        application: { name: "Testing Application", id: "2" },
        ...f?.options,
        ...c.options,
        context: f?.context,
        theme: "ash",
        backdrop: false,
      });
      const browser = await getBrowser();
      const page = await browser.newPage({ viewport: { width: 480, height: 800 } });
      try {
        await page.setContent(html, { waitUntil: "load" });
        await page.evaluate("document.fonts.ready");
        await page.evaluate("window.__layout && window.__layout()");
        const query = JSON.stringify(c.expect.map(([s, i]) => [s, i]));
        const rects = (await page.evaluate(`(() => {
          const box = document.querySelector(".modal").getBoundingClientRect();
          const out = { box: [box.width, box.height], items: [] };
          for (const [s, i] of ${query}) {
            const el = document.querySelectorAll(s)[i];
            if (!el) { out.items.push(null); continue; }
            const r = el.getBoundingClientRect();
            out.items.push([r.x - box.x, r.y - box.y, r.width, r.height]);
          }
          return out;
        })()`)) as { box: [number, number]; items: (Rect | null)[] };
        const round = (r: number[]) => r.map((n) => Math.round(n * 10) / 10);
        if (c.box) expect(round(rects.box), "modal size").toEqual(c.box);
        c.expect.forEach(([sel, i, want], k) => {
          const got = rects.items[k];
          expect(got, `${sel}[${i}] exists`).not.toBeNull();
          const diffs = got!.map((v, j) => Math.abs(v - want[j]));
          expect(Math.max(...diffs), `${sel}[${i}]: got ${round(got!)} want ${want}`).toBeLessThanOrEqual(0.55);
        });
      } finally {
        await page.close();
      }
    });
  }
});
