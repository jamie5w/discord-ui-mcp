/**
 * File attachments: file cards (generic attachments and the Components V2 File
 * component) and text previews (text/code attachments), as measured in Discord.
 */
import type { Attachment } from "../types.js";
import { readFile } from "node:fs/promises";
import { esc, formatBytes } from "./util.js";
import { localPath } from "./local-files.js";

const DOC_BODY =
  '<path fill="#d3d6fd" d="M72 29.3v60.3c0 2.24 0 3.36-.44 4.22a4 4 0 0 1-1.74 1.74c-.86.44-1.98.44-4.22.44H6.4c-2.24 0-3.36 0-4.22-.44a4 4 0 0 1-1.74-1.74C0 92.96 0 91.84 0 89.6V6.4c0-2.24 0-3.36.44-4.22A4 4 0 0 1 2.18.44C3.04 0 4.16 0 6.4 0h36.3c1.96 0 2.94 0 3.86.22.5.12.98.28 1.44.5V17.6c0 2.24 0 3.36.44 4.22a4 4 0 0 0 1.74 1.74c.86.44 1.98.44 4.22.44h16.88c.22.46.38.94.5 1.44.22.92.22 1.9.22 3.86Z"/>' +
  '<path fill="#939bf9" d="M68.26 20.26c1.38 1.38 2.06 2.06 2.56 2.88.18.28.32.56.46.86H54.4c-2.24 0-3.36 0-4.22-.44a4 4 0 0 1-1.74-1.74C48 20.96 48 19.84 48 17.6V.72c.3.14.58.28.86.46.82.5 1.5 1.18 2.88 2.56Z"/>';

const GLYPHS: Record<string, string> = {
  text: '<path fill="#5865f2" fill-rule="evenodd" d="M56 40H40v4h16Zm0 12H40v4h16ZM16 64h40v4H16Zm40 12H16v4h40ZM26 56h-4V44h-6v-4h16v4h-6Z"/>',
  archive:
    '<path fill="#5865f2" fill-rule="evenodd" d="M24 24a8 8 0 0 0 7.72-10.08L28 0h-8l-3.72 13.92A8 8 0 0 0 24 24Zm0-4a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 20v-8h-8v8Zm0 8h8v-8h-8Zm0 8v-8h-8v8Zm0 8h8v-8h-8Zm0 8v-8h-8v8Zm0 8h8v-8h-8Zm0 8h-8v-8h8Zm0 0h8v8h-8Z"/>',
  unknown: "",
};

const ARCHIVE_EXT = /\.(zip|rar|7z|tar|gz|tgz|bz2|xz|zst)$/i;
const TEXT_EXT =
  /\.(txt|md|markdown|log|csv|tsv|json|jsonc|yaml|yml|toml|ini|cfg|conf|xml|html?|css|scss|less|js|mjs|cjs|jsx|ts|tsx|py|rb|rs|go|java|kt|kts|c|h|cpp|hpp|cc|cs|php|lua|sh|bash|zsh|ps1|bat|sql|swift|dart|r|scala|ex|exs|erl|hs|clj|vue|svelte)$/i;

export function isTextFile(name: string): boolean {
  return TEXT_EXT.test(name);
}

export function fileIcon(name: string): string {
  const kind = ARCHIVE_EXT.test(name) ? "archive" : TEXT_EXT.test(name) ? "text" : "unknown";
  return `<svg class="file-icon" viewBox="0 0 72 96" fill="none" aria-hidden="true">${DOC_BODY}${GLYPHS[kind]}</svg>`;
}

/** File card used for non-image attachments and the Components V2 File component. */
export function renderFileCard(name: string, size: number | undefined): string {
  const sizeHtml = typeof size === "number" ? `<div class="file-size">${esc(formatBytes(size))}</div>` : "";
  return `<div class="file-card">${fileIcon(name)}<div class="file-inner"><div class="file-name">${esc(name)}</div>${sizeHtml}</div></div>`;
}

const CODE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.6 7.8 4 12l5.6 4.2a1 1 0 0 1 .4.8v1.98c0 .21-.24.33-.4.2l-8.1-6.4a1 1 0 0 1 0-1.56l8.1-6.4c.16-.13.4-.01.4.2V7a1 1 0 0 1-.4.8ZM14.4 7.8 20 12l-5.6 4.2a1 1 0 0 0-.4.8v1.98c0 .21.24.33.4.2l8.1-6.4a1 1 0 0 0 0-1.56l-8.1-6.4a.25.25 0 0 0-.4.2V7a1 1 0 0 0 .4.8Z"/></svg>';
const EXPAND_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 3a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 1 1-2 0V5.41l-5.3 5.3a1 1 0 0 1-1.4-1.42L18.58 4H15a1 1 0 0 1-1-1ZM5.41 20H9a1 1 0 1 1 0 2H3a1 1 0 0 1-1-1v-6a1 1 0 1 1 2 0v3.59l5.3-5.3a1 1 0 0 1 1.4 1.42L5.42 20Z"/></svg>';
const MORE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10-2a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"/></svg>';

function previewSize(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

/** Text preview card that Discord shows for text and code attachments. */
export function renderTextPreview(a: Attachment & { text: string }): string {
  const size = a.size ?? new TextEncoder().encode(a.text).length;
  const lines = a.text.replace(/\r\n/g, "\n").split("\n").slice(0, 100).join("\n");
  return (
    `<div class="text-preview"><div class="text"><pre><code>${esc(lines)}</code></pre></div>` +
    `<div class="footer"><div class="name-section"><div class="file-name">${esc(a.filename)}</div><div class="file-size">${previewSize(size)}</div></div>` +
    `<div class="gap"></div>${CODE_ICON}${EXPAND_ICON}${MORE_ICON}</div></div>`
  );
}

/**
 * Fetches the text of a text attachment for its preview: from `text`, a data: URL, an http(s) URL or a local file.
 * Returns undefined when it cannot be read; the attachment is then shown as a file card.
 */
export async function loadAttachmentText(a: Attachment & { text?: string }, url: string | undefined): Promise<string | undefined> {
  if (typeof a.text === "string") return a.text;
  if (!url) return undefined;
  try {
    if (url.startsWith("data:")) {
      const comma = url.indexOf(",");
      const meta = url.slice(5, comma);
      const data = url.slice(comma + 1);
      return meta.endsWith(";base64") ? Buffer.from(data, "base64").toString("utf8") : decodeURIComponent(data);
    }
    if (/^https?:\/\//.test(url)) {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return undefined;
      const buf = new Uint8Array(await res.arrayBuffer());
      return new TextDecoder().decode(buf.slice(0, 64 * 1024));
    }
    const path = localPath(url);
    if (path) return new TextDecoder().decode((await readFile(path)).subarray(0, 64 * 1024));
  } catch {
    return undefined;
  }
  return undefined;
}
