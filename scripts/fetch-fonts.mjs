#!/usr/bin/env node
/**
 * Fetches Discord's UI fonts (gg sans, gg mono) from the Discord web client
 * into a local cache directory, for use by the renderer.
 *
 * The fonts are proprietary to Discord and are NOT redistributed with this
 * project: every user fetches their own copy, and the cache lives outside the
 * repository by default.
 *
 * Usage:
 *   node scripts/fetch-fonts.mjs [--out <dir>] [--force]
 *
 * Output directory, in order of precedence:
 *   --out <dir>
 *   $DISCORD_VISUALISER_FONT_DIR
 *   the platform cache dir (see defaultCacheDir below)
 *
 * Writes <dir>/manifest.json describing each downloaded face.
 */
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const ORIGIN = "https://discord.com";
const WANTED_FAMILIES = new Set(["gg sans", "gg mono"]);
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const CONCURRENCY = 16;

function defaultCacheDir() {
  const app = "discord-visualiser-mcp";
  if (process.platform === "win32") {
    return join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), app, "fonts");
  }
  if (process.platform === "darwin") {
    return join(homedir(), "Library", "Caches", app, "fonts");
  }
  return join(process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache"), app, "fonts");
}

function parseArgs(argv) {
  const args = { out: undefined, force: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out") args.out = argv[++i];
    else if (argv[i] === "--force") args.force = true;
    else if (argv[i] === "--help" || argv[i] === "-h") {
      console.log("Usage: node scripts/fetch-fonts.mjs [--out <dir>] [--force]");
      process.exit(0);
    } else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return args;
}

async function get(path, as = "text") {
  const res = await fetch(new URL(path, ORIGIN), { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status} ${res.statusText}`);
  return as === "text" ? res.text() : Buffer.from(await res.arrayBuffer());
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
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
function extractFaces(css) {
  const faces = [];
  for (const [, body] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const prop = (name) => body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`))?.[1].trim();
    const family = prop("font-family")?.replace(/^["']|["']$/g, "");
    if (!family || !WANTED_FAMILIES.has(family)) continue;
    const url = body.match(/url\(\s*["']?([^"')]+\.woff2)["']?\s*\)/)?.[1];
    if (!url) continue;
    faces.push({
      family,
      weight: Number(prop("font-weight") ?? 400),
      style: prop("font-style") ?? "normal",
      url,
    });
  }
  return faces;
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const outDir = resolve(args.out ?? process.env.DISCORD_VISUALISER_FONT_DIR ?? defaultCacheDir());

  console.log("Reading Discord web client…");
  const html = await get("/app");
  const stylesheets = [...new Set(html.match(/\/assets\/[\w.-]+\.css/g) ?? [])];
  if (stylesheets.length === 0) throw new Error("No stylesheets found in the Discord web client HTML.");

  console.log(`Scanning ${stylesheets.length} stylesheets for font definitions…`);
  const found = (await mapLimit(stylesheets, CONCURRENCY, async (path) => extractFaces(await get(path)))).flat();

  // De-duplicate by family/weight/style.
  const faces = [...new Map(found.map((f) => [`${f.family}|${f.weight}|${f.style}`, f])).values()].sort(
    (a, b) => a.family.localeCompare(b.family) || a.weight - b.weight || a.style.localeCompare(b.style),
  );
  for (const family of WANTED_FAMILIES) {
    if (!faces.some((f) => f.family === family)) throw new Error(`No @font-face found for "${family}".`);
  }

  await mkdir(outDir, { recursive: true });
  const manifest = {
    source: ORIGIN,
    fetchedAt: new Date().toISOString(),
    faces: await mapLimit(faces, CONCURRENCY, async (face) => {
      const file = `${face.family.replace(/\s+/g, "-")}-${face.weight}${face.style === "italic" ? "-italic" : ""}.woff2`;
      const dest = join(outDir, file);
      if (args.force || !(await exists(dest))) {
        const bytes = await get(face.url, "buffer");
        if (bytes.subarray(0, 4).toString("latin1") !== "wOF2") {
          throw new Error(`${face.url} is not a WOFF2 file.`);
        }
        await writeFile(dest, bytes);
        console.log(`  downloaded ${file} (${(bytes.length / 1024).toFixed(1)} KiB)`);
      } else {
        console.log(`  cached     ${file}`);
      }
      return { family: face.family, weight: face.weight, style: face.style, file, url: new URL(face.url, ORIGIN).href };
    }),
  };

  await writeFile(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`\n${manifest.faces.length} font faces ready in ${outDir}`);
}

main().catch((err) => {
  console.error(`fetch-fonts failed: ${err.message}`);
  process.exit(1);
});
