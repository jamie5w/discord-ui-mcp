import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

/** Where Discord's fonts are cached; setup/fetch-fonts.ts writes here. */
export function fontDir(): string {
  if (process.env.DISCORD_VISUALISER_FONT_DIR) return process.env.DISCORD_VISUALISER_FONT_DIR;
  const app = "discord-visualiser-mcp";
  if (process.platform === "win32") {
    return join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), app, "fonts");
  }
  if (process.platform === "darwin") return join(homedir(), "Library", "Caches", app, "fonts");
  return join(process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache"), app, "fonts");
}

interface Manifest {
  faces: { family: string; weight: number; style: string; file: string }[];
}

export interface FontCss {
  css: string;
  /** Set when Discord's fonts could not be loaded and fallbacks are used. */
  warning?: string;
}

let cached: Promise<FontCss> | undefined;

export function loadFontCss(): Promise<FontCss> {
  cached ??= build().catch((err: Error) => {
    cached = undefined;
    return {
      css: "",
      warning:
        `Discord's fonts (gg sans, gg mono) were not found in ${fontDir()} (${err.message}). ` +
        "Text uses fallback fonts, so sizes and line wrapping will not match Discord. Run `npx discord-visualiser-mcp fetch-fonts` to fix this.",
    };
  });
  return cached;
}

async function build(): Promise<FontCss> {
  const dir = fontDir();
  const manifest = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8")) as Manifest;
  const rules = await Promise.all(
    manifest.faces.map(async (f) => {
      const data = (await readFile(join(dir, f.file))).toString("base64");
      return `@font-face{font-family:"${f.family}";font-style:${f.style};font-weight:${f.weight};font-display:block;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
    }),
  );
  if (!manifest.faces.some((f) => f.family === "gg sans")) throw new Error("manifest has no gg sans faces");
  return { css: rules.join("\n") };
}
