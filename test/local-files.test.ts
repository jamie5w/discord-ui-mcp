import { describe, it, expect, afterAll, beforeAll } from "vitest";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PNG } from "pngjs";
import { renderMessages } from "../src/render/index.js";
import { closeBrowser } from "../src/render/browser.js";
import { localPath, inlineLocalImages } from "../src/render/local-files.js";

let dir: string;
let red: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "dv-local-"));
  const png = new PNG({ width: 40, height: 30 });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([255, 0, 0, 255], i);
  red = join(dir, "red image.png");
  await writeFile(red, PNG.sync.write(png));
  await writeFile(join(dir, "notes.txt"), "hello from disk");
});

afterAll(async () => {
  await closeBrowser();
  await rm(dir, { recursive: true, force: true });
});

describe("localPath", () => {
  it("recognises paths and file URLs, not other URLs", () => {
    expect(localPath("C:\\img\\a.png")).toBe("C:\\img\\a.png");
    expect(localPath("C:/img/a.png")).toBe("C:/img/a.png");
    expect(localPath("\\\\server\\share\\a.png")).toBe("\\\\server\\share\\a.png");
    expect(localPath("img/a.png")).toBe(resolve("img/a.png"));
    expect(localPath(pathToFileURL(red).href)).toBe(red);
    for (const url of ["https://x.test/a.png", "http://x/a", "data:image/png;base64,AA", "attachment://a.png", "//cdn.test/a.png", ""]) {
      expect(localPath(url)).toBeUndefined();
    }
  });
});

describe("inlineLocalImages", () => {
  it("inlines readable local files and leaves the rest", async () => {
    const html = `<img src="${red}" alt=""><img class="x" src="https://x.test/a.png"><img src="${join(dir, "missing.png")}">`;
    const out = await inlineLocalImages(html);
    expect(out).toMatch(/^<img src="data:image\/png;base64,[A-Za-z0-9+/=]+" alt="">/);
    expect(out).toContain('src="https://x.test/a.png"');
    expect(out).toContain(join(dir, "missing.png"));
  });
});

describe("rendering local images", () => {
  it("shows a local embed image and a file:// gallery image", { timeout: 60000 }, async () => {
    const res = await renderMessages(
      [
        { message: { embeds: [{ title: "Local", image: { url: red } }] } },
        {
          message: {
            flags: 32768,
            components: [{ type: 12, items: [{ media: { url: "attachment://red.png" } }] }],
          },
        },
      ],
      { context: { attachments: { "red.png": pathToFileURL(red).href } }, now: "2026-12-17T12:00:00Z" },
    );
    expect(res.warnings.filter((w) => w.startsWith("Images that failed"))).toEqual([]);
    // The returned HTML keeps the paths; only the page that is screenshotted gets data URLs.
    expect(res.html).not.toContain("data:image/png");
    const png = PNG.sync.read(res.png);
    let redPixels = 0;
    for (let i = 0; i < png.data.length; i += 4) {
      if (png.data[i] > 240 && png.data[i + 1] < 15 && png.data[i + 2] < 15) redPixels++;
    }
    expect(redPixels).toBeGreaterThan(1000);
  });

  it("previews local text attachments", { timeout: 60000 }, async () => {
    const res = await renderMessages([{ message: { attachments: [{ filename: "notes.txt", url: join(dir, "notes.txt") }] } }]);
    expect(res.html).toContain("hello from disk");
  });
});
