import { describe, it, expect, afterAll } from "vitest";
import { PNG } from "pngjs";
import { renderMatrix } from "../src/render/index.js";
import { closeBrowser } from "../src/render/browser.js";

afterAll(() => closeBrowser());

const messages = [{ message: { content: "Hello **world**" }, timestamp: "2026-12-17T12:00:00Z" }];

describe("renderMatrix", () => {
  it("renders one labelled panel per theme and width in a single image", { timeout: 60000 }, async () => {
    const res = await renderMatrix(messages, { themes: ["dark", "light", "sunset"], widths: [500, 300], now: "2026-12-17T12:00:00Z" });
    expect(res.panels.map((p) => `${p.label}@${p.width}`)).toEqual([
      "Dark@500", "Light@500", "Sunset@500", "Dark@300", "Light@300", "Sunset@300",
    ]);
    // Three 500px panels per row, 16px gaps and outer padding.
    expect(res.width).toBe(3 * 500 + 4 * 16);
    const png = PNG.sync.read(res.png);
    expect(png.width).toBe(res.width);
    expect(png.height).toBe(res.height);
    // Each theme's colours are scoped to its own panel.
    expect(res.html).toContain(".t0{");
    expect(res.html).toContain(".t2{");
    expect(res.html.match(/class="panel-label"/g)).toHaveLength(6);
  });

  it("labels custom themes and rejects too many panels", { timeout: 60000 }, async () => {
    const res = await renderMatrix(messages, { themes: [{ base: "ash", tokens: { "bg-chat": "#102030" } }], labels: false });
    expect(res.panels[0].label).toBe("Custom 1 (Ash)");
    expect(res.html).not.toContain('class="panel-label"');
    await expect(renderMatrix(messages, { themes: Array(41).fill("dark") })).rejects.toThrow(/Too many panels/);
  });
});
