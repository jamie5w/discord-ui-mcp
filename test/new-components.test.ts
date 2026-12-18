/**
 * Rendering of the components Discord added in December 2026: overflow menus, collapsibles,
 * color pickers and thumbnail sizes.
 *
 * These check structure and the sizes Discord documents, not layout measured from the client:
 * the thumbnail sizes (85, 60 and 40px) come from the screenshots in Discord's developer docs.
 * Measure the fixtures (24-26, modals/06) in Discord and add geometry cases to replace them.
 */
import { describe, it, expect, afterAll } from "vitest";
import { buildHtml, buildModalHtml } from "../src/render/index.js";
import { getBrowser, closeBrowser } from "../src/render/browser.js";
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
    const { input, context } = await loadFixture("26-thumbnail-sizes");
    const wide = await measure([input], 800, [".v2-thumbnail img"], context);
    expect(wide[".v2-thumbnail img"].map((r) => r.w)).toEqual([85, 85, 60, 60, 40]);
    expect(wide[".v2-thumbnail img"].map((r) => r.h)).toEqual([85, 85, 60, 60, 40]);
    const narrow = await measure([input], 420, [".v2-thumbnail img"], context);
    expect(narrow[".v2-thumbnail img"].map((r) => r.w)).toEqual([60, 85, 40, 60, 40]);
  });
});

describe("overflow menus", () => {
  it("draws a 32px square button beside the other buttons and as a section accessory", { timeout: 60000 }, async () => {
    const { input, context } = await loadFixture("24-overflow-menu");
    const r = await measure([input], 800, [".button.overflow", ".action-row .button", ".overflow-popout"], context);
    expect(r[".button.overflow"]).toHaveLength(2);
    for (const b of r[".button.overflow"]) expect([b.w, b.h]).toEqual([32, 32]);
    // Mute, Warn, then the menu, 8px apart.
    const [, warn, more] = r[".action-row .button"];
    expect(more.x - (warn.x + warn.w)).toBe(8);
    expect(r[".overflow-popout"]).toHaveLength(0);
  });

  it("draws an opened menu 8px below its button, outside the container, and grows the image to fit it", { timeout: 60000 }, async () => {
    const { input, context } = await loadFixture("24-overflow-menu");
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
    const r2 = await measure([row], 800, [".overflow-popout", ".menu-separator", ".menu-group-label", ".menu-link-icon"], context);
    expect(r2[".menu-separator"]).toHaveLength(1);
    expect(r2[".menu-group-label"]).toHaveLength(1);
    expect(r2[".menu-link-icon"]).toHaveLength(1);
  });
});

describe("collapsibles", () => {
  it("shows the components of expanded items only", { timeout: 60000 }, async () => {
    const { input, context } = await loadFixture("25-collapsible");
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
    const pickers = res.html.split('class="select color-picker"').slice(1);
    expect(pickers).toHaveLength(3);
    expect(pickers[0]).toContain("background:#5865F2");
    expect(pickers[0]).toContain('class="color-hex">#5865F2');
    expect(pickers[0]).not.toContain('class="clear"');
    expect(pickers[1]).toContain("color-swatch empty");
    expect(pickers[2]).toContain('class="color-hex">#D19245');
    expect(pickers[2]).toContain('class="clear"');
    // Required pickers get the asterisk, optional ones don't.
    expect(res.html.match(/class="m-required"/g)).toHaveLength(1);
  });
});
