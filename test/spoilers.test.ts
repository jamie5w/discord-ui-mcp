import { describe, it, expect } from "vitest";
import { buildHtml } from "../src/render/index.js";
import { isSpoilerAttachment } from "../src/render/spoiler.js";
import { loadFixture } from "./load-fixture.js";

const count = (html: string, s: string) => html.split(s).length - 1;

async function html(fixture: string, reveal_spoilers?: boolean): Promise<string> {
  const { input, context } = await loadFixture(fixture);
  return (await buildHtml([input], { context, reveal_spoilers, now: "2026-12-17T12:00:00Z" })).html;
}

describe("spoilers", () => {
  it("recognises every way Discord marks an attachment as a spoiler", () => {
    expect(isSpoilerAttachment({ filename: "SPOILER_a.png" })).toBe(true);
    expect(isSpoilerAttachment({ filename: "a.png", is_spoiler: true })).toBe(true);
    expect(isSpoilerAttachment({ filename: "a.png", flags: 8 })).toBe(true);
    expect(isSpoilerAttachment({ filename: "a.png", flags: 32 })).toBe(false);
    expect(isSpoilerAttachment({ filename: "spoiler_a.png" })).toBe(false);
  });

  it("hides spoilered attachments: images, text previews and files", async () => {
    const h = await html("24-spoiler-attachments");
    expect(count(h, '<div class="spoiler-warning">')).toBe(3);
    expect(count(h, 'class="spoiler-content blur"')).toBe(3);
    expect(count(h, 'class="spoiler"')).toBe(1);
  });

  it("spoilers only the marked item of a gallery", async () => {
    const h = await html("25-spoiler-gallery");
    expect(count(h, '<div class="spoiler-warning">')).toBe(1);
    expect(count(h, 'class="tile"')).toBe(1);
  });

  it("hides V2 thumbnails, gallery items and containers with a blur, and files outright", async () => {
    const h = await html("26-v2-spoilers");
    expect(count(h, '<div class="spoiler-warning">')).toBe(6);
    expect(count(h, 'class="spoiler-content blur"')).toBe(5);
    expect(count(h, 'class="spoiler-content hide"')).toBe(1);
    expect(count(h, 'class="spoiler-box stretch"')).toBe(2);
  });

  it("reveal_spoilers reveals text, media, files and containers", async () => {
    for (const f of ["24-spoiler-attachments", "25-spoiler-gallery", "26-v2-spoilers"]) {
      const h = await html(f, true);
      expect(h, f).not.toContain('<div class="spoiler-warning">');
      expect(h, f).not.toMatch(/spoiler-content (blur|hide)/);
    }
    expect(count(await html("26-v2-spoilers", true), "revealed")).toBeGreaterThanOrEqual(6);
    expect(await html("24-spoiler-attachments", true)).toContain('class="spoiler revealed"');
  });
});
