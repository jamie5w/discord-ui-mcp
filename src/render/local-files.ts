/**
 * Local image files. The page is loaded with setContent (an about:blank origin),
 * where Chromium refuses file:// and plain paths, so local images are read here
 * and inlined as data: URLs before the screenshot.
 */
import { readFile } from "node:fs/promises";
import { extname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".apng": "image/apng",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".jfif": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".bmp": "image/bmp",
  ".ico": "image/x-icon",
};

/**
 * The file path a URL refers to, or undefined when it is not local: file:// URLs,
 * absolute paths (C:\..., C:/..., /..., \\server\share) and relative paths (from the working directory).
 */
export function localPath(url: string): string | undefined {
  const u = url.trim();
  if (!u) return undefined;
  if (/^file:/i.test(u)) {
    try {
      return fileURLToPath(u);
    } catch {
      return undefined;
    }
  }
  if (/^[a-z]:[\\/]/i.test(u) || u.startsWith("\\\\")) return u; // Windows drive or UNC path
  if (u.startsWith("//")) return undefined; // protocol-relative URL
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return undefined; // http:, https:, data:, blob:, attachment: ...
  return isAbsolute(u) ? u : resolve(u);
}

/** Reads a local file as a data: URL, or undefined when it can't be read. */
export async function localDataUrl(path: string): Promise<string | undefined> {
  try {
    const data = await readFile(path);
    const mime = MIME[extname(path).toLowerCase()] ?? "application/octet-stream";
    return `data:${mime};base64,${data.toString("base64")}`;
  } catch {
    return undefined;
  }
}

function unescapeAttr(s: string): string {
  return s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

/**
 * Replaces every <img src> that names a local file with the file's data: URL.
 * Files that can't be read are left as they are, so they show up as failed images.
 */
export async function inlineLocalImages(html: string): Promise<string> {
  const re = /(<img\b[^>]*?\ssrc=")([^"]*)(")/g;
  const paths = new Map<string, string | undefined>();
  for (const m of html.matchAll(re)) {
    const src = m[2];
    if (paths.has(src)) continue;
    paths.set(src, localPath(unescapeAttr(src)));
  }
  const inlined = new Map<string, string>();
  await Promise.all(
    [...paths].map(async ([src, path]) => {
      if (!path) return;
      const data = await localDataUrl(path);
      if (data) inlined.set(src, data);
    }),
  );
  if (!inlined.size) return html;
  return html.replace(re, (all, pre: string, src: string, post: string) => (inlined.has(src) ? pre + inlined.get(src) + post : all));
}
