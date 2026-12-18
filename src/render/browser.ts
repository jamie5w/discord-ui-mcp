import { chromium, type Browser } from "playwright-core";

let browserPromise: Promise<Browser> | undefined;

/**
 * Launches Chromium once and reuses it. Tries, in order:
 *   1. DISCORD_UI_CHROME (path to a Chrome/Chromium executable)
 *   2. installed Google Chrome, 3. installed Microsoft Edge,
 *   4. Playwright's own Chromium (`npx playwright install chromium`).
 * Discord's desktop and web clients run on Chromium, so text shaping and
 * layout match it exactly.
 */
export function getBrowser(): Promise<Browser> {
  browserPromise ??= launch().catch((err) => {
    browserPromise = undefined;
    throw err;
  });
  return browserPromise;
}

/** The browsers to try, in order, each with a name for messages. */
export function browserCandidates(args: string[] = ["--hide-scrollbars"]): { name: string; launch: () => Promise<Browser> }[] {
  // DISCORD_VISUALISER_CHROME is the name from before the project was renamed.
  const exe = process.env.DISCORD_UI_CHROME ?? process.env.DISCORD_VISUALISER_CHROME;
  return [
    ...(exe ? [{ name: `DISCORD_UI_CHROME (${exe})`, launch: () => chromium.launch({ executablePath: exe, args }) }] : []),
    { name: "Google Chrome", launch: () => chromium.launch({ channel: "chrome", args }) },
    { name: "Microsoft Edge", launch: () => chromium.launch({ channel: "msedge", args }) },
    { name: "Playwright's Chromium", launch: () => chromium.launch({ args }) },
  ];
}

async function launch(): Promise<Browser> {
  const errors: string[] = [];
  for (const candidate of browserCandidates()) {
    try {
      const b = await candidate.launch();
      b.on("disconnected", () => (browserPromise = undefined));
      return b;
    } catch (err) {
      errors.push((err as Error).message.split("\n")[0]);
    }
  }
  throw new Error(
    "Could not start a Chromium browser. Install Google Chrome or Microsoft Edge, set DISCORD_UI_CHROME to a Chromium executable, " +
      "or run `npx discord-ui-mcp init` to download Playwright's Chromium.\n" +
      errors.join("\n"),
  );
}

export async function closeBrowser(): Promise<void> {
  const b = await browserPromise?.catch(() => undefined);
  browserPromise = undefined;
  await b?.close();
}

export interface ScreenshotOptions {
  width: number;
  scale: number;
  timeoutMs: number;
}

export interface ScreenshotResult {
  png: Buffer;
  width: number;
  height: number;
  /** Images that failed to load. */
  failedImages: string[];
}

/** Chromium cannot capture screenshots much larger than this on a side. */
const MAX_SIDE = 16000;

export async function screenshotHtml(html: string, opts: ScreenshotOptions): Promise<ScreenshotResult> {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: opts.width, height: 600 },
    deviceScaleFactor: opts.scale,
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: "load", timeout: opts.timeoutMs });
    await page.evaluate(() => document.fonts.ready);
    const failedImages = await page.evaluate(() =>
      Array.from(document.images)
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.src.slice(0, 200)),
    );
    await page.evaluate(() => (window as unknown as { __layout?: () => void }).__layout?.());
    const root = page.locator("#root");
    const box = await root.boundingBox();
    const side = Math.max(box?.width ?? 0, box?.height ?? 0) * opts.scale;
    if (side > MAX_SIDE) {
      throw new Error(
        `The image would be ${Math.round((box?.width ?? 0) * opts.scale)}x${Math.round((box?.height ?? 0) * opts.scale)} px, more than the ${MAX_SIDE} px a side the browser can capture. ` +
          "Use a lower scale, fewer themes or widths, or a different number of columns.",
      );
    }
    const png = await root.screenshot({ type: "png", animations: "disabled", timeout: opts.timeoutMs });
    return { png, width: Math.round(box?.width ?? opts.width), height: Math.round(box?.height ?? 0), failedImages };
  } finally {
    await context.close();
  }
}
