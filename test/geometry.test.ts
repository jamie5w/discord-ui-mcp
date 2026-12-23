/**
 * Layout regression test against the Discord client.
 *
 * Every expected rectangle below was measured from the real Discord web client
 * (visual refresh, Ash theme, 1264px message list, en-GB) after posting the
 * fixture in test/fixtures with scripts/send-fixtures.mjs. Rectangles are
 * [x, y, width, height] relative to the message's <li>. For the two V2 gallery
 * fixtures only the gallery and tile sizes were measured in Discord; their y
 * positions are this renderer's, kept to catch regressions.
 *
 * Requires the gg sans fonts (npm run fetch-fonts) and Chrome, Edge or
 * Playwright's Chromium.
 */
import { describe, it, expect, afterAll } from "vitest";
import { buildHtml } from "../src/render/index.js";
import { getBrowser, closeBrowser } from "../src/render/browser.js";
import { loadFontCss } from "../src/fonts.js";
import { loadFixture } from "./load-fixture.js";

type Rect = [number, number, number, number];
interface Case {
  fixture: string;
  grouped: boolean;
  expect: [selector: string, index: number, rect: Rect][];
  li?: [number, number];
}

const CASES: Case[] = [
  {
    fixture: "01-markdown",
    grouped: false,
    li: [1264, 561.8],
    expect: [
      [".header .bot-tag", 0, [208.1, 5.6, 33.5, 15]],
      [".header-timestamp", 0, [249.6, 3, 30.8, 20]],
      [".message-content h1", 0, [72, 32, 1168, 33]],
      [".message-content h2", 0, [72, 81, 1168, 27.5]],
      [".message-content h3", 0, [72, 124.5, 1168, 22]],
      [".message-content small", 0, [72, 154.5, 1168, 19.3]],
      [".message-content strong", 0, [173.4, 173.8, 31.4, 21]],
      [".message-content code.inline", 0, [448.6, 174.8, 97.2, 20]],
      [".spoiler", 0, [370, 173.8, 46.1, 21]],
      [".blockquote-container", 0, [72, 221.8, 1168, 44]],
      [".message-content > ul", 0, [88, 269.8, 1152, 126]],
      ["a.anchor", 0, [72, 399.8, 80.9, 21]],
      ["a.anchor", 1, [185.4, 399.8, 178.8, 21]],
      [".mention", 0, [131.6, 421.8, 75, 21]],
      [".mention", 1, [243.2, 421.8, 150, 21]],
      [".md-timestamp", 0, [431.1, 421.8, 252.3, 21]],
      [".md-timestamp", 1, [721, 421.8, 125, 21]],
      [".emoji-container", 0, [113.3, 443.8, 22, 22]],
      ["pre", 0, [72, 471.8, 1051.2, 88]],
    ],
  },
  {
    fixture: "02-emoji-only",
    grouped: true,
    li: [1264, 52],
    expect: [
      [".emoji-container.jumbo", 0, [72, 2, 48, 48]],
      [".emoji-container.jumbo", 2, [168, 2, 48, 48]],
    ],
  },
  {
    fixture: "03-embed-full",
    grouped: true,
    li: [1264, 611.4],
    expect: [
      ["article", 0, [72, 26, 432, 581.4]],
      [".embed-author", 0, [88, 37, 303, 24]],
      [".embed-title", 0, [88, 69, 303, 22]],
      [".embed-description", 0, [88, 99, 303, 85]],
      [".embed-fields", 0, [88, 192, 303, 130]],
      [".embed-field", 0, [88, 192, 94.2, 38]],
      [".embed-field", 1, [190.2, 192, 96.3, 38]],
      [".embed-field", 2, [294.5, 192, 96.5, 38]],
      [".embed-field", 3, [88, 238, 303, 38]],
      [".embed-field", 4, [88, 284, 146.3, 38]],
      [".embed-field", 5, [242.3, 284, 148.7, 38]],
      [".embed-image img", 0, [88, 338, 399, 224.4]],
      [".embed-thumbnail img", 0, [407, 37, 80, 80]],
      [".embed-footer", 0, [88, 570.4, 399, 20]],
      [".embed-footer-separator", 0, [177.8, 572.4, 3.6, 16]],
    ],
  },
  {
    fixture: "04-embed-simple",
    grouped: true,
    expect: [
      ["article", 0, [72, 4, 350.9, 46]],
      ["article", 1, [72, 54, 163.8, 50]],
    ],
  },
  {
    fixture: "05-embed-gallery",
    grouped: true,
    expect: [
      [".gallery", 0, [88, 79, 399, 254.3]],
      [".gallery .tile", 3, [289.5, 208.1, 197.5, 125.1]],
    ],
  },
  {
    fixture: "06-buttons",
    grouped: true,
    li: [1264, 100],
    expect: [
      [".button", 0, [72, 26, 72.1, 32]],
      [".button", 1, [152.1, 26, 88.3, 32]],
      [".button", 4, [404.4, 26, 73.7, 32]],
      [".button", 5, [72, 64, 111.1, 32]],
      [".button", 6, [191.1, 64, 60, 32]],
      [".button", 8, [343.5, 64, 125.1, 32]],
      [".button img", 0, [84, 70.4, 19.3, 19.3]],
      [".launch-icon", 0, [450.1, 34, 16, 16]],
    ],
  },
  {
    fixture: "07-selects",
    grouped: true,
    li: [1264, 208],
    expect: [
      [".select", 0, [72, 26, 400, 40]],
      [".select .placeholder", 0, [85, 38, 352, 16]],
      [".select .option img", 0, [85, 81, 22, 22]],
      [".select .option-label", 0, [115, 82, 114, 20]],
      [".select svg", 0, [445, 37, 18, 18]],
      [".select svg", 2, [445, 127.5, 18, 18]],
      [".search-placeholder", 0, [85, 127.5, 336, 21]],
    ],
  },
  {
    fixture: "08-v2-showcase",
    grouped: true,
    li: [1264, 725.8],
    expect: [
      [".v2", 0, [72, 4, 600, 717.8]],
      [".v2-container", 0, [72, 4, 600, 626.5]],
      [".v2 h1", 0, [89, 21, 566, 33]],
      [".v2-section", 0, [89, 89.3, 566, 45.3]],
      [".v2-accessory", 0, [568.9, 89.3, 86.1, 32]],
      [".v2-text-children > *", 1, [89, 115.3, 566, 19.3]],
      [".v2-separator", 0, [89, 142.5, 566, 1]],
      [".v2-section", 1, [89, 151.5, 566, 85]],
      [".v2-thumbnail", 0, [570, 151.5, 85, 85]],
      [".v2-separator", 1, [89, 252.5, 566, 0]],
      [".gallery .tile", 1, [374, 268.5, 281, 280]],
      [".v2-separator", 2, [89, 564.5, 566, 1]],
      [".action-row .button", 1, [169.9, 581.5, 65.5, 32]],
      [".v2 > .v2-text", 0, [72, 638.5, 600, 22]],
      [".v2-container", 1, [72, 668.5, 600, 53.3]],
    ],
  },
  {
    fixture: "09-v2-gallery-1-5",
    grouped: true,
    expect: [
      [".gallery", 0, [72, 31.3, 600, 353]],
      [".gallery .single img", 0, [72, 31.3, 467, 350]],
      [".gallery", 1, [72, 419.5, 600, 280]],
      [".row3 .tile", 0, [72, 734.8, 397.3, 350]],
      [".grid2 .tile", 3, [374, 1297, 298, 173]],
      [".gallery", 4, [72, 1505.3, 600, 481]],
    ],
  },
  {
    fixture: "10-v2-gallery-6-10",
    grouped: true,
    expect: [
      [".gallery", 0, [72, 31.3, 599, 398]],
      [".gallery", 1, [72, 464.5, 599, 682]],
      [".gallery", 3, [72, 1899, 599, 599]],
      [".gallery", 4, [72, 2533.3, 599, 883]],
      [".grid3 .tile", 2, [474, 31.3, 197, 197]],
    ],
  },
  {
    fixture: "11-attachments",
    grouped: false,
    li: [1264, 599],
    expect: [
      [".gallery img", 0, [72, 48, 550, 309]],
      [".text-preview", 0, [72, 372, 302, 185]],
      [".text-preview code", 0, [81, 381, 276, 116]],
      [".text-preview .footer", 0, [72, 498, 302, 59]],
      [".text-preview svg", 2, [339, 518, 18, 18]],
      [".reaction", 1, [128, 563, 52, 30]],
      [".reaction-count", 0, [105, 570, 12, 16]],
      [".add-reaction", 0, [184, 563, 34, 30]],
      [".edited-ts", 0, [221.9, 25, 33.6, 20]],
    ],
  },
  {
    fixture: "12-v2-files",
    grouped: true,
    expect: [
      [".v2", 0, [72, 4, 466, 578.3]],
      [".file-card", 0, [89, 48.3, 432, 74]],
      [".file-icon", 0, [106, 65.3, 30, 40]],
      [".file-name", 0, [144, 67.3, 360, 20]],
      [".gallery img", 0, [89, 130.3, 263, 350]],
      [".file-card", 1, [72, 508.3, 432, 74]],
    ],
  },
  {
    fixture: "13-file-attachment",
    grouped: true,
    li: [1264, 90],
    expect: [
      [".file-card", 0, [72, 12, 432, 74]],
      [".file-size", 0, [127, 51, 360, 16]],
    ],
  },
  {
    fixture: "14-role-mention",
    grouped: false,
    li: [1264, 48],
    expect: [[".mention", 0, [139.2, 24, 80.7, 21]]],
  },
  {
    fixture: "16-role-quiet",
    grouped: true,
    li: [1264, 26],
    expect: [
      [".mention", 0, [278.9, 2, 80.7, 21]],
      [".mention", 1, [436.8, 2, 79.7, 21]],
    ],
  },
  {
    fixture: "17-interaction-public",
    grouped: false,
    li: [1264, 70],
    expect: [
      [".executed-command", 0, [72, 2, 1168, 18]],
      [".ec-avatar", 0, [72, 3, 16, 16]],
      [".ec-username", 0, [92, 2, 53.6, 18]],
      [".ec-command", 0, [184.3, 2, 76.4, 18]],
      [".ec-icon", 0, [186.3, 6, 10, 10]],
      [".avatar", 0, [16, 26, 40, 40]],
      [".header .bot-tag", 0, [208.1, 27.6, 33.5, 15]],
      [".message-content", 0, [0, 46, 1240, 22]],
    ],
  },
  {
    fixture: "18-ephemeral",
    grouped: false,
    li: [1264, 210],
    expect: [
      ["article", 0, [72, 70, 273.7, 76]],
      [".ephemeral-footer", 0, [72, 190, 1168, 16]],
      [".eph-icon", 0, [72, 190, 16, 16]],
      [".dismiss", 0, [207.8, 190, 86, 16]],
    ],
  },
  {
    fixture: "19-ephemeral-v2",
    grouped: false,
    li: [1264, 199.3],
    expect: [
      [".v2-container", 0, [72, 48, 277.4, 123.3]],
      [".ephemeral-footer", 0, [72, 179.3, 1168, 16]],
      [".dismiss", 0, [207.8, 179.3, 86, 16]],
    ],
  },
  {
    fixture: "20-ephemeral-mention",
    grouped: false,
    li: [1264, 94],
    expect: [[".ephemeral-footer", 0, [72, 74, 1168, 16]]],
  },
  {
    fixture: "21-selects-no-placeholder",
    grouped: false,
    li: [1264, 286],
    expect: [
      [".select", 0, [72, 48, 400, 40]],
      [".select", 1, [72, 94, 400, 50]],
      [".select .tag", 0, [85, 103, 87.8, 32]],
      [".select .tag", 1, [176.8, 103, 74.8, 32]],
      [".select", 2, [72, 150, 400, 40]],
      [".select", 3, [72, 196, 400, 40]],
      [".select", 4, [72, 242, 400, 40]],
    ],
  },
  {
    fixture: "22-selects-defaults",
    grouped: true,
    li: [1264, 296],
    expect: [
      [".select", 0, [72, 26, 400, 40]],
      [".select", 1, [72, 72, 400, 78]],
      [".pill-item", 0, [79, 77, 119.6, 30]],
      [".pill-item", 1, [204.6, 77, 181.6, 30]],
      [".pills-input", 0, [83, 111, 56.1, 32]],
      [".select", 2, [72, 156, 400, 42]],
      [".value-icon", 0, [85, 165, 24, 24]],
      [".select .clear", 0, [425, 169, 16, 16]],
      [".select", 3, [72, 204, 400, 42]],
      [".select", 4, [72, 252, 400, 40]],
    ],
  },
  {
    fixture: "23-selects-pills",
    grouped: true,
    li: [1264, 282.5],
    expect: [
      [".select", 0, [72, 26, 400, 42]],
      [".value-icon", 0, [85, 35, 24, 24]],
      [".select .clear", 0, [425, 39, 16, 16]],
      [".select", 1, [72, 74, 400, 45.5]],
      [".pill-item", 0, [79, 79, 120.9, 30]],
      [".pills-input", 0, [209.9, 80.5, 56.1, 32]],
      [".select", 2, [72, 125.5, 400, 45.5]],
      [".pill-item", 1, [79, 130.5, 110.6, 30]],
      [".select", 3, [72, 177, 400, 45.5]],
      [".pill-item", 2, [79, 182, 119.6, 30]],
      [".pill-item", 3, [204.6, 182, 120.9, 30]],
      [".pills-input", 2, [335.5, 183.5, 56.1, 32]],
      [".select", 4, [72, 228.5, 400, 50]],
      [".select .tag", 0, [85, 237.5, 129.6, 32]],
    ],
  },
  {
    fixture: "24-spoiler-attachments",
    grouped: false,
    li: [1264, 643],
    expect: [
      [".spoiler-box", 0, [72, 48, 550, 309]],
      [".spoiler-box", 1, [72, 372, 302, 185]],
      [".spoiler-box", 2, [72, 565, 432, 74]],
      [".spoiler-warning", 0, [303.6, 187, 86.8, 31]],
      [".spoiler-warning", 1, [179.6, 449, 86.8, 31]],
      [".spoiler-warning", 2, [244.6, 586.5, 86.8, 31]],
    ],
  },
  {
    fixture: "25-spoiler-gallery",
    grouped: true,
    li: [1264, 303],
    expect: [
      [".spoiler-box", 0, [349, 26, 273, 273]],
      [".spoiler-warning", 0, [442.1, 147, 86.8, 31]],
    ],
  },
  {
    fixture: "26-v2-spoilers",
    grouped: true,
    li: [1264, 1023.8],
    expect: [
      [".spoiler-box", 0, [587, 4, 85, 85]],
      [".spoiler-box", 1, [72, 97, 467, 350]],
      [".spoiler-box", 2, [374, 458, 298, 280]],
      [".spoiler-box", 3, [72, 746, 432, 74]],
      [".spoiler-box", 4, [72, 828, 600, 130.5]],
      [".spoiler-box", 5, [72, 966.5, 600, 53.3]],
      [".spoiler-warning", 0, [586.1, 31, 86.8, 31]],
      [".spoiler-warning", 1, [262.1, 256.5, 86.8, 31]],
      [".spoiler-warning", 2, [479.6, 582.5, 86.8, 31]],
      [".spoiler-warning", 3, [244.6, 767.5, 86.8, 31]],
      [".spoiler-warning", 4, [328.6, 877.8, 86.8, 31]],
      [".spoiler-warning", 5, [328.6, 977.6, 86.8, 31]],
    ],
  },
  {
    fixture: "27-overflow-menu",
    grouped: false,
    li: [1264, 183.3],
    expect: [
      [".button.overflow", 0, [208, 56, 32, 32]],
      [".button.overflow .overflow-icon", 0, [216, 64, 16, 16]],
      [".button.overflow", 1, [471.1, 113, 32, 32]],
      [".v2-container", 0, [72, 96, 448.1, 83.3]],
    ],
  },
  {
    fixture: "28-collapsible",
    grouped: true,
    li: [1264, 530],
    expect: [
      [".v2-collapsible", 0, [72, 75, 600, 227]],
      [".collapsible-item", 0, [89, 92, 566, 167]],
      [".collapsible-label", 0, [89, 92, 540, 18]],
      [".collapsible-chevron svg", 0, [637, 92, 18, 18]],
      [".collapsible-item", 1, [89, 259, 566, 26]],
      [".v2-collapsible", 1, [89, 357, 566, 152]],
      [".collapsible-item", 2, [89, 357, 566, 110]],
      [".collapsible-desc", 0, [89, 375, 540, 16]],
      [".collapsible-chevron svg", 2, [637, 365, 18, 18]],
      [".collapsible-item", 3, [89, 467, 566, 42]],
    ],
  },
  {
    fixture: "29-thumbnail-sizes",
    grouped: true,
    expect: [
      [".v2", 0, [72, 4, 219, 415]],
      [".v2-thumbnail", 0, [206, 45, 85, 85]],
      [".v2-thumbnail", 1, [206, 138, 85, 85]],
      [".v2-thumbnail", 2, [231, 231, 60, 60]],
      [".v2-thumbnail", 3, [231, 299, 60, 60]],
      [".v2-thumbnail", 4, [251, 367, 40, 40]],
    ],
  },
  {
    fixture: "30-collapsible-media",
    grouped: true,
    li: [1264, 1691],
    expect: [
      [".v2-collapsible", 0, [72, 4, 600, 1515]],
      [".collapsible-item", 0, [89, 21, 566, 315]],
      [".collapsible-body", 0, [89, 39, 566, 288]],
      [".tile", 0, [89, 47, 281, 280]],
      [".tile", 1, [374, 47, 281, 280]],
      [".collapsible-item", 1, [89, 336, 566, 719]],
      [".tile", 2, [89, 386, 566, 280]],
      [".tile", 3, [89, 670, 186, 186]],
      [".tile", 8, [469, 860, 186, 186]],
      [".collapsible-item", 2, [89, 1055, 566, 447]],
      [".collapsible-body", 2, [89, 1081, 566, 421]],
      [".tile", 9, [89, 1089, 566, 318.8]],
      [".v2-separator", 0, [89, 1418.8, 566, 1]],
      [".file-card", 0, [89, 1427.8, 432, 74]],
      [".v2-container", 0, [72, 1527, 600, 160]],
      [".v2-thumbnail", 0, [595, 1570, 60, 60]],
      [".spoiler-warning", 0, [581.6, 1584.5, 86.8, 31]],
      [".button.overflow", 0, [157, 1638, 32, 32]],
    ],
  },
];

const fontsMissing = !!(await loadFontCss()).warning;

afterAll(() => closeBrowser());

describe.skipIf(fontsMissing)("layout matches the Discord client", () => {
  for (const c of CASES) {
    it(c.fixture, { timeout: 60000 }, async () => {
      const { input, context } = await loadFixture(c.fixture);
      const { html } = await buildHtml([{ ...input, grouped: c.grouped }], {
        theme: "ash",
        width: 1264,
        locale: "en-GB",
        time_zone: "UTC",
        now: "2026-12-17T12:00:00Z",
        context,
      });
      const browser = await getBrowser();
      const page = await browser.newPage({ viewport: { width: 1264, height: 800 } });
      try {
        await page.setContent(html, { waitUntil: "load" });
        await page.evaluate("document.fonts.ready");
        await page.evaluate("window.__layout && window.__layout()");
        const query = JSON.stringify(c.expect.map(([s, i]) => [s, i]));
        const rects = (await page.evaluate(`(() => {
          const li = document.querySelector(".messages > li").getBoundingClientRect();
          const out = { li: [li.width, li.height], items: [] };
          for (const [s, i] of ${query}) {
            const el = document.querySelectorAll(s)[i];
            if (!el) { out.items.push(null); continue; }
            const r = el.getBoundingClientRect();
            out.items.push([r.x - li.x, r.y - li.y, r.width, r.height]);
          }
          return out;
        })()`)) as { li: [number, number]; items: (Rect | null)[] };
        const round = (r: number[]) => r.map((n) => Math.round(n * 10) / 10);
        if (c.li) expect(round(rects.li), "message <li> size").toEqual(c.li);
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
