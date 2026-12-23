/**
 * Rendering of the components Discord added in December 2026: overflow menus, collapsibles,
 * color pickers and thumbnail sizes. Their closed layout is in geometry.test.ts and
 * modal-geometry.test.ts; this file covers what those can't: responsive thumbnail sizes, opened
 * overflow menus and the HTML of each state.
 *
 * Measured in the Discord web client (Ash, December 2026): thumbnails 85, 60 and 40px, with the
 * responsive sizes a step smaller once a message is 576px wide or less (580px: full size), and
 * the opened menus' rects below, relative to the message <li>.
 */
import { describe, it, expect, afterAll } from "vitest";
import { buildHtml, buildModalHtml } from "../src/render/index.js";
import { getBrowser, closeBrowser } from "../src/render/browser.js";
import { loadFontCss } from "../src/fonts.js";
import { loadFixture, loadModalFixture } from "./load-fixture.js";
import type { RenderMessageInput } from "../src/types.js";

afterAll(() => closeBrowser());

type Rect = { x: number; y: number; w: number; h: number };

/** Lays out messages in the browser and returns rects of selectors, relative to #root. */
async function measure(messages: RenderMessageInput[], width: number, selectors: string[], context = {}) {
  const { html } = await buildHtml(messages, { theme: "ash", width, now: "2026-12-17T12:00:00Z", context });
  const browser = await getBrowser();
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  try {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate("window.__layout && window.__layout()");
    return (await page.evaluate(`(() => {
      const root = document.querySelector("#root").getBoundingClientRect();
      const out = { root: { x: 0, y: 0, w: root.width, h: root.height } };
      for (const s of ${JSON.stringify(selectors)}) {
        out[s] = [...document.querySelectorAll(s)].map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.x - root.x, y: r.y - root.y, w: r.width, h: r.height };
        });
      }
      return out;
    })()`)) as Record<string, Rect[]> & { root: Rect };
  } finally {
    await page.close();
  }
}

describe("thumbnail sizes", () => {
  it("renders 85, 85, 60, 60 and 40px in a wide chat, and shrinks the responsive sizes in a narrow one", { timeout: 60000 }, async () => {
    const { input, context } = await loadFixture("29-thumbnail-sizes");
    const wide = await measure([input], 800, [".v2-thumbnail img"], context);
    expect(wide[".v2-thumbnail img"].map((r) => r.w)).toEqual([85, 85, 60, 60, 40]);
    expect(wide[".v2-thumbnail img"].map((r) => r.h)).toEqual([85, 85, 60, 60, 40]);
    const narrow = await measure([input], 576, [".v2-thumbnail img"], context);
    expect(narrow[".v2-thumbnail img"].map((r) => r.w)).toEqual([60, 85, 40, 60, 40]);
    const justWide = await measure([input], 580, [".v2-thumbnail img"], context);
    expect(justWide[".v2-thumbnail img"].map((r) => r.w)).toEqual([85, 85, 60, 60, 40]);
  });
});

describe("overflow menus", () => {
  it("draws a 32px square button beside the other buttons and as a section accessory", { timeout: 60000 }, async () => {
    const { input, context } = await loadFixture("27-overflow-menu");
    const r = await measure([input], 800, [".button.overflow", ".action-row .button", ".overflow-popout"], context);
    expect(r[".button.overflow"]).toHaveLength(2);
    for (const b of r[".button.overflow"]) expect([b.w, b.h]).toEqual([32, 32]);
    // Mute, Warn, then the menu, 8px apart.
    const [, warn, more] = r[".action-row .button"];
    expect(more.x - (warn.x + warn.w)).toBe(8);
    expect(r[".overflow-popout"]).toHaveLength(0);
  });

  it("draws an opened menu 8px below its button, outside the container, and grows the image to fit it", { timeout: 60000 }, async () => {
    const { input, context } = await loadFixture("27-overflow-menu");
    const closed = await measure([input], 800, [], context);
    const msg = structuredClone(input);
    const comps = msg.message.components!;
    comps[2].components![0].accessory!.open = true;
    const r = await measure([msg], 800, [".overflow-popout", ".button.overflow", ".menu-item", ".menu-item.danger", ".menu-separator", ".menu-group-label"], context);
    const [pop] = r[".overflow-popout"];
    const button = r[".button.overflow"][1];
    expect(pop.y).toBeCloseTo(button.y + button.h + 8, 1);
    expect(pop.x + pop.w).toBeLessThanOrEqual(800 - 8 + 0.01);
    expect(r[".menu-item"]).toHaveLength(3);
    expect(r[".menu-item.danger"]).toHaveLength(1);
    expect(r[".menu-separator"]).toHaveLength(0);
    expect(r.root.h).toBeGreaterThan(closed.root.h);
    expect(pop.y + pop.h + 16).toBeCloseTo(r.root.h, 0);

    const row = structuredClone(input);
    row.message.components![1].components![2].open = true;
    const r2 = await measure([row], 800, [".overflow-popout", ".menu-separator", ".menu-group-label", ".menu-icon.right"], context);
    expect(r2[".menu-separator"]).toHaveLength(1);
    expect(r2[".menu-group-label"]).toHaveLength(1);
    expect(r2[".menu-icon.right"]).toHaveLength(1);
  });
});

describe("collapsibles", () => {
  it("shows the components of expanded items only", { timeout: 60000 }, async () => {
    const { input, context } = await loadFixture("28-collapsible");
    const { html } = await buildHtml([input], { context });
    expect(html.match(/class="collapsible-item/g)).toHaveLength(4);
    expect(html.match(/class="collapsible-item expanded"/g)).toHaveLength(2);
    expect(html).toContain("Bort:");
    expect(html).not.toContain("Cows can");
    expect(html).toContain('class="collapsible-desc">Sign-ups close on Friday.');
    const r = await measure([input], 800, [".v2-collapsible", ".collapsible-item"], context);
    // Full width (600px) at the top level; items stack inside the box.
    expect(r[".v2-collapsible"][0].w).toBe(600);
    const [first, second] = r[".collapsible-item"];
    // The divider is the second item's top border.
    expect(second.y).toBeCloseTo(first.y + first.h, 1);
  });
});

describe("color pickers", () => {
  it("shows the swatch and hex value, a clear button on optional pickers, and a placeholder when unset", { timeout: 60000 }, async () => {
    const { modal, options, context } = await loadModalFixture("06-color-picker");
    const res = await buildModalHtml(modal, { ...options, context });
    const pickers = res.html.split('class="m-color"').slice(1);
    expect(pickers).toHaveLength(3);
    expect(pickers[0]).toContain('class="m-swatch" style="background:#5865F2"');
    expect(pickers[0]).toContain('class="m-color-value">#5865F2');
    expect(pickers[0]).not.toContain("m-color-clear");
    expect(pickers[1]).toContain("m-swatch empty");
    expect(pickers[1]).toContain('class="m-color-value placeholder">Choose a color');
    expect(pickers[2]).toContain('class="m-color-value">#D19245');
    expect(pickers[2]).toContain("m-color-clear");
    // Required pickers get the asterisk, optional ones don't.
    expect(res.html.match(/class="m-required"/g)).toHaveLength(1);
  });
});

const fontsMissing = !!(await loadFontCss()).warning;

describe.skipIf(fontsMissing)("opened overflow menus match the Discord client", () => {
  const li = async (open: (input: RenderMessageInput) => void, selectors: string[]) => {
    const { input, context } = await loadFixture("27-overflow-menu");
    const msg = structuredClone(input);
    open(msg);
    const { html } = await buildHtml([{ ...msg, grouped: false }], { theme: "ash", width: 1264, locale: "en-GB", time_zone: "UTC", now: "2026-12-17T12:00:00Z", context });
    const browser = await getBrowser();
    const page = await browser.newPage({ viewport: { width: 1264, height: 800 } });
    try {
      await page.setContent(html, { waitUntil: "load" });
      await page.evaluate("document.fonts.ready");
      await page.evaluate("window.__layout && window.__layout()");
      return (await page.evaluate(`(() => {
        const li = document.querySelector(".messages > li").getBoundingClientRect();
        return ${JSON.stringify(selectors)}.map((s) => [...document.querySelectorAll(s)].map((el) => {
          const r = el.getBoundingClientRect();
          return [r.x - li.x, r.y - li.y, r.width, r.height].map((n) => Math.round(n * 10) / 10);
        }));
      })()`)) as number[][][];
    } finally {
      await page.close();
    }
  };
  const close = (got: number[], want: number[]) => expect(Math.max(...got.map((v, i) => Math.abs(v - want[i]))), `got ${got} want ${want}`).toBeLessThanOrEqual(0.55);

  it("the action row menu: group label, items, separator and link", { timeout: 60000 }, async () => {
    const [[pop], items, [label], [sep]] = await li((m) => void (m.message.components![1].components![2].open = true), [".overflow-popout", ".menu-item", ".menu-group-label", ".menu-separator"]);
    close(pop, [208, 96, 145.9, 175]);
    close(label, [217, 105, 127.9, 36]);
    close(items[0], [217, 141, 127.9, 34]);
    close(items[1], [217, 175, 127.9, 34]);
    close(sep, [217, 217, 127.9, 1]);
    close(items[2], [217, 226, 127.9, 36]);
  });

  it("the section accessory menu: emoji, description and disabled items", { timeout: 60000 }, async () => {
    const [[pop], items] = await li((m) => void (m.message.components![2].components![0].accessory!.open = true), [".overflow-popout", ".menu-item"]);
    close(pop, [472, 153, 144, 140]);
    close(items[0], [481, 162, 126, 36]);
    close(items[1], [481, 198, 126, 52]);
    close(items[2], [481, 250, 126, 34]);
  });

  // Discord drew this menu above its button for lack of room, so its rects are relative to the menu.
  it("long text: group labels and descriptions wrap, item labels are cut off, at most 320px wide", { timeout: 60000 }, async () => {
    const [[pop], items, [label], [sep]] = await li(
      (m) =>
        void (m.message.components![1].components![2] = {
          type: 25,
          open: true,
          groups: [
            {
              label: "A group label that is long enough to need more than one line or be cut off",
              components: [
                { type: 26, custom_id: "a", label: "A very long menu action item label that will not fit in the menu at all, surely", description: "A long description that is close to the limit of one hundred characters so it has to wrap" },
                { type: 26, custom_id: "b", label: "Delete", style: 2, description: "This cannot be undone", emoji: { name: "🔥" } },
              ],
            },
            { components: [{ type: 26, style: 3, label: "Docs", url: "https://discord.com/developers/docs", description: "Opens a page", disabled: true }] },
          ],
        }),
      [".overflow-popout", ".menu-item", ".menu-group-label", ".menu-separator"],
    );
    const rel = (r: number[]) => [r[0] - pop[0], r[1] - pop[1], r[2], r[3]];
    close(pop.slice(2), [320, 263]);
    close(rel(label), [9, 9, 302, 56]);
    close(rel(items[0]), [9, 65, 302, 68]);
    close(rel(items[1]), [9, 133, 302, 52]);
    close(rel(sep), [9, 193, 302, 1]);
    close(rel(items[2]), [9, 202, 302, 52]);
  });
});
