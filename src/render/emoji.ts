import twemojiModule from "@twemoji/api";
import { esc } from "./util.js";
import type { PartialEmoji } from "../types.js";

// The package is CommonJS; its type declarations do not match how Node exposes it.
const twemoji = twemojiModule as unknown as { parse(text: string, options: object): string };

const BASE = "https://cdn.jsdelivr.net/gh/jdecked/twemoji@17.0.3/assets/svg/";
const MARK = "\u0000E";

function twemojiUrl(icon: string): string {
  return `${BASE}${icon}.svg`;
}

/**
 * Splits plain text into HTML, replacing unicode emoji with Twemoji images.
 * Returns the HTML and how many emoji were found.
 */
export function emojifyText(text: string): { html: string; count: number } {
  const found: { icon: string; raw: string }[] = [];
  // Parse first (twemoji only touches emoji), then escape the text between emoji.
  const marked = twemoji.parse(text, {
    callback: (icon: string) => icon,
    attributes: () => ({}),
  }) as string;
  // twemoji.parse on a string returns <img ... alt="😀" src="1f600">; extract them.
  const parts: string[] = [];
  let last = 0;
  const re = /<img class="emoji" draggable="false" alt="([^"]*)" src="([^"]*)"\/>/g;
  let m: RegExpExecArray | null;
  let plain = "";
  while ((m = re.exec(marked))) {
    plain += marked.slice(last, m.index) + MARK;
    found.push({ raw: m[1], icon: m[2] });
    last = m.index + m[0].length;
  }
  plain += marked.slice(last);
  // `marked` escapes nothing in the text itself; it is the original text with img tags inserted.
  const segments = plain.split(MARK);
  segments.forEach((seg, i) => {
    parts.push(esc(seg));
    if (i < found.length) parts.push(emojiImg(twemojiUrl(found[i].icon), found[i].raw));
  });
  return { html: parts.join(""), count: found.length };
}

export function emojiImg(src: string, alt: string, extraClass = ""): string {
  return `<span class="emoji-container${extraClass ? " " + extraClass : ""}"><img class="emoji" src="${esc(src)}" alt="${esc(alt)}" draggable="false"></span>`;
}

export function customEmojiUrl(id: string, animated: boolean, overrides?: Record<string, string>): string {
  return overrides?.[id] ?? `https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "webp"}?size=96&quality=lossless`;
}

/** Image URL for a component emoji (button, select option). */
export function partialEmojiUrl(e: PartialEmoji, overrides?: Record<string, string>): string | undefined {
  if (e.id) return customEmojiUrl(e.id, !!e.animated, overrides);
  if (!e.name) return undefined;
  const { html } = emojifyText(e.name);
  const m = /src="([^"]+)"/.exec(html);
  return m ? m[1].replace(/&amp;/g, "&") : undefined;
}
