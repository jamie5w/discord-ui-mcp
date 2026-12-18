/**
 * Fetches Discord's UI fonts (gg sans, gg mono) from the Discord web client
 * into a local cache directory, for use by the renderer.
 *
 * The fonts are proprietary to Discord and are NOT redistributed with this
 * project: every user fetches their own copy, and the cache lives outside the
 * repository by default (see fontDir() in ../fonts.ts).
 *
 * Writes <dir>/manifest.json describing each downloaded face.
 */
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fontDir } from "../fonts.js";

const ORIGIN = "https://discord.com";
const WANTED_FAMILIES = new Set(["gg sans", "gg mono"]);
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const CONCURRENCY = 16;

export interface FetchFontsOptions {
  /** Output directory. Default: fontDir(). */
  out?: string;
  /** Download again even if a file is already cached. */
  force?: boolean;
  /** Progress lines. Default: none. */
  log?: (line: string) => void;
}

export interface FetchFontsResult {
  dir: string;
  faces: number;
  downloaded: number;
}

interface Face {
  family: string;
  weight: number;
  style: string;
  url: string;
}

async function get(path: string): Promise<string>;
async function get(path: string, as: "buffer"): Promise<Buffer>;
async function get(path: string, as: "text" | "buffer" = "text"): Promise<string | Buffer> {
  const res = await fetch(new URL(path, ORIGIN), { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status} ${res.statusText}`);
  return as === "text" ? res.text() : Buffer.from(await res.arrayBuffer());
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

/** Parses @font-face rules for the wanted families out of a stylesheet. */
export function extractFaces(css: string): Face[] {
  const faces: Face[] = [];
  for (const [, body] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const prop = (name: string) => body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`))?.[1].trim();
    const family = prop("font-family")?.replace(/^["']|["']$/g, "");
    if (!family || !WANTED_FAMILIES.has(family)) continue;
    const url = body.match(/url\(\s*["']?([^"')]+\.woff2)["']?\s*\)/)?.[1];
    if (!url) continue;
    faces.push({ family, weight: Number(prop("font-weight") ?? 400), style: prop("font-style") ?? "normal", url });
  }
  return faces;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** True when a font manifest with gg sans faces is already cached. */
export async function fontsInstalled(dir = fontDir()): Promise<boolean> {
  try {
    const manifest = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8")) as { faces?: { family: string }[] };
    return !!manifest.faces?.some((f) => f.family === "gg sans");
  } catch {
    return false;
  }
}

export async function fetchFonts(opts: FetchFontsOptions = {}): Promise<FetchFontsResult> {
  const log = opts.log ?? (() => {});
  const outDir = resolve(opts.out ?? fontDir());

  log("Reading Discord web client…");
  const html = await get("/app");
  const stylesheets = [...new Set(html.match(/\/assets\/[\w.-]+\.css/g) ?? [])];
  if (stylesheets.length === 0) throw new Error("No stylesheets found in the Discord web client HTML.");

  log(`Scanning ${stylesheets.length} stylesheets for font definitions…`);
  const found = (await mapLimit(stylesheets, CONCURRENCY, async (path) => extractFaces(await get(path)))).flat();

  // De-duplicate by family/weight/style.
  const faces = [...new Map(found.map((f) => [`${f.family}|${f.weight}|${f.style}`, f])).values()].sort(
    (a, b) => a.family.localeCompare(b.family) || a.weight - b.weight || a.style.localeCompare(b.style),
  );
  for (const family of WANTED_FAMILIES) {
    if (!faces.some((f) => f.family === family)) throw new Error(`No @font-face found for "${family}".`);
  }

  await mkdir(outDir, { recursive: true });
  let downloaded = 0;
  const manifest = {
    source: ORIGIN,
    fetchedAt: new Date().toISOString(),
    faces: await mapLimit(faces, CONCURRENCY, async (face) => {
      const file = `${face.family.replace(/\s+/g, "-")}-${face.weight}${face.style === "italic" ? "-italic" : ""}.woff2`;
      const dest = join(outDir, file);
      if (opts.force || !(await exists(dest))) {
        const bytes = await get(face.url, "buffer");
        if (bytes.subarray(0, 4).toString("latin1") !== "wOF2") throw new Error(`${face.url} is not a WOFF2 file.`);
        await writeFile(dest, bytes);
        downloaded++;
        log(`  downloaded ${file} (${(bytes.length / 1024).toFixed(1)} KiB)`);
      } else {
        log(`  cached     ${file}`);
      }
      return { family: face.family, weight: face.weight, style: face.style, file, url: new URL(face.url, ORIGIN).href };
    }),
  };

  await writeFile(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return { dir: outDir, faces: manifest.faces.length, downloaded };
}
