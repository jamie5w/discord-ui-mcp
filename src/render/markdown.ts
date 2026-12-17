/**
 * Discord-flavoured markdown: parser and HTML renderer.
 *
 * Modelled on the simple-markdown rule set Discord uses: rules are tried in
 * order at each position; block rules (headings, subtext, quotes, lists) only
 * match at the start of a line. Newlines stay in text, because Discord renders
 * message markup with `white-space: break-spaces`.
 */
import { esc, cssColor, withAlpha, formatMarkdownTimestamp, type FormatOptions } from "./util.js";
import { emojifyText, customEmojiUrl, emojiImg } from "./emoji.js";
import { highlight } from "./highlight.js";
import type { MentionContext, Attachment } from "../types.js";

export type MdNode =
  | { type: "text"; content: string }
  | { type: "strong" | "em" | "u" | "s" | "spoiler"; children: MdNode[] }
  | { type: "inlineCode"; content: string }
  | { type: "codeBlock"; lang?: string; content: string }
  | { type: "blockQuote"; children: MdNode[] }
  | { type: "heading"; level: number; children: MdNode[] }
  | { type: "subtext"; children: MdNode[] }
  | { type: "list"; ordered: boolean; start: number; items: MdNode[][] }
  | { type: "link"; target: string; children: MdNode[] }
  | { type: "url"; target: string }
  | { type: "mention"; kind: "user" | "role" | "channel" | "everyone" | "here"; id?: string }
  | { type: "command"; name: string; id: string }
  | { type: "timestamp"; unix: number; style: string }
  | { type: "customEmoji"; id: string; name: string; animated: boolean };

export interface ParseOptions {
  /** Allow headings, subtext, lists, block quotes. False for titles/names. */
  blocks: boolean;
  /** Allow masked links [text](url). */
  maskedLinks: boolean;
}

interface State extends ParseOptions {
  inQuote: boolean;
}

type Match = { node: MdNode | MdNode[]; length: number } | null;
type Rule = (src: string, state: State, lineStart: boolean, prev: string) => Match;

// ---------------------------------------------------------------- block rules

const HEADING = /^(#{1,3}) +([^\n]+?) *(?:\n|$)/;
const SUBTEXT = /^-# +([^\n]+?) *(?:\n|$)/;
const QUOTE_ALL = /^ *>>> +([\s\S]*)/;
const QUOTE_LINES = /^( *> [^\n]*(?:\n *> [^\n]*)*\n?)/;
const LIST_LINE = /^( *)([*-]|\d{1,9}\.) +([^\n]*)(?:\n|$)/;
const CODE_BLOCK = /^```(?:([a-z0-9_+\-.#]+?)\n)?\n*([^\n][\s\S]*?)\n*```/i;

const heading: Rule = (src, st, lineStart) => {
  if (!st.blocks || !lineStart) return null;
  const m = HEADING.exec(src);
  if (!m) return null;
  return { node: { type: "heading", level: m[1].length, children: parseInline(m[2], st) }, length: m[0].length };
};

const subtext: Rule = (src, st, lineStart) => {
  if (!st.blocks || !lineStart) return null;
  const m = SUBTEXT.exec(src);
  if (!m) return null;
  return { node: { type: "subtext", children: parseInline(m[1], st) }, length: m[0].length };
};

const blockQuote: Rule = (src, st, lineStart) => {
  if (!st.blocks || !lineStart || st.inQuote) return null;
  let m = QUOTE_ALL.exec(src);
  if (m) {
    return { node: { type: "blockQuote", children: parseNodes(m[1], { ...st, inQuote: true }) }, length: m[0].length };
  }
  m = QUOTE_LINES.exec(src);
  if (!m) return null;
  const inner = m[1].replace(/\n$/, "").split("\n").map((l) => l.replace(/^ *> /, "")).join("\n");
  return { node: { type: "blockQuote", children: parseNodes(inner, { ...st, inQuote: true }) }, length: m[0].length };
};

interface RawItem {
  indent: number;
  bullet: string;
  text: string;
}

function buildList(items: RawItem[], st: State): MdNode {
  const first = items[0];
  const ordered = /\d/.test(first.bullet);
  const start = ordered ? parseInt(first.bullet, 10) : 1;
  const out: MdNode[][] = [];
  let i = 0;
  while (i < items.length) {
    const it = items[i];
    const children: MdNode[] = parseInline(it.text, st);
    let j = i + 1;
    const nested: RawItem[] = [];
    while (j < items.length && items[j].indent > first.indent) nested.push(items[j++]);
    if (nested.length) children.push(buildList(nested, st));
    out.push(children);
    i = j;
  }
  return { type: "list", ordered, start, items: out };
}

const list: Rule = (src, st, lineStart) => {
  if (!st.blocks || !lineStart) return null;
  const items: RawItem[] = [];
  let pos = 0;
  for (;;) {
    const m = LIST_LINE.exec(src.slice(pos));
    if (!m) break;
    if (items.length === 0 && m[1].length > 0) return null; // a list must start unindented
    items.push({ indent: m[1].length, bullet: m[2], text: m[3] });
    pos += m[0].length;
  }
  if (!items.length) return null;
  return { node: buildList(items, st), length: pos };
};

const codeBlock: Rule = (src) => {
  const m = CODE_BLOCK.exec(src);
  if (!m) return null;
  let length = m[0].length;
  if (src[length] === "\n") length++; // a code block is a block: swallow the newline after it
  return { node: { type: "codeBlock", lang: m[1]?.toLowerCase(), content: m[2] }, length };
};

// --------------------------------------------------------------- inline rules

const ESCAPE = /^\\([^0-9A-Za-z\s])/;
const AUTOLINK = /^<(https?:\/\/[^ >]+)>/;
const URL_RE = /^(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/;
const LINK = /^\[((?:\[[^\]]*\]|[^[\]]|\](?=[^[]*\]))*)\]\(\s*<?((?:\([^)]*\)|[^\s\\]|\\.)*?)>?(?:\s+['"]([\s\S]*?)['"])?\s*\)/;
const USER = /^<@!?(\d+)>/;
const ROLE = /^<@&(\d+)>/;
const CHANNEL = /^<#(\d+)>/;
const EVERYONE = /^@(everyone|here)\b/;
const COMMAND = /^<\/((?:[-_\p{L}\p{N}]{1,32})(?: [-_\p{L}\p{N}]{1,32}){0,2}):(\d+)>/u;
const TIMESTAMP = /^<t:(-?\d{1,17})(?::([tTdDfFR]))?>/;
const CUSTOM_EMOJI = /^<(a?):(\w{2,32}):(\d{17,21})>/;
const INLINE_CODE = /^(`+)([\s\S]*?[^`])\1(?!`)/;
const STRONG_EM = /^\*\*\*((?:\\[\s\S]|[^\\])+?)\*\*\*(?!\*)/;
const STRONG = /^\*\*((?:\\[\s\S]|[^\\])+?)\*\*(?!\*)/;
const UNDERLINE = /^__((?:\\[\s\S]|[^\\])+?)__(?!_)/;
const EM_STAR = /^\*(?=\S)((?:\*\*|\\[\s\S]|\s+(?:\\[\s\S]|[^\s*\\]|\*\*)|[^\s*\\])+?)\*(?!\*)/;
const EM_UNDERSCORE = /^_((?:__|\\[\s\S]|[^\\_])+?)_(?![A-Za-z0-9_])/;
const STRIKE = /^~~([\s\S]+?)~~/;
const SPOILER = /^\|\|([\s\S]+?)\|\|/;
const TEXT = /^[\s\S]+?(?=[^0-9A-Za-z\sÀ-￿]|\n| {2,}\n|\w+:\S|$)/;

function inlineRule(re: RegExp, make: (m: RegExpExecArray, st: State) => MdNode | MdNode[]): Rule {
  return (src, st) => {
    const m = re.exec(src);
    return m ? { node: make(m, st), length: m[0].length } : null;
  };
}

const rules: Rule[] = [
  heading,
  subtext,
  codeBlock,
  blockQuote,
  list,
  inlineRule(ESCAPE, (m) => ({ type: "text", content: m[1] })),
  inlineRule(AUTOLINK, (m) => ({ type: "url", target: m[1] })),
  inlineRule(URL_RE, (m) => ({ type: "url", target: m[1] })),
  (src, st) => {
    if (!st.maskedLinks) return null;
    const m = LINK.exec(src);
    if (!m || !/^https?:\/\//i.test(m[2])) return null;
    return { node: { type: "link", target: m[2], children: parseInline(m[1], { ...st, maskedLinks: false }) }, length: m[0].length };
  },
  inlineRule(USER, (m) => ({ type: "mention", kind: "user", id: m[1] })),
  inlineRule(ROLE, (m) => ({ type: "mention", kind: "role", id: m[1] })),
  inlineRule(CHANNEL, (m) => ({ type: "mention", kind: "channel", id: m[1] })),
  inlineRule(COMMAND, (m) => ({ type: "command", name: m[1], id: m[2] })),
  inlineRule(TIMESTAMP, (m) => ({ type: "timestamp", unix: Number(m[1]), style: m[2] ?? "f" })),
  inlineRule(CUSTOM_EMOJI, (m) => ({ type: "customEmoji", animated: m[1] === "a", name: m[2], id: m[3] })),
  (src, st, _ls, prev) => {
    // @everyone / @here only count at a word boundary.
    if (prev && /[A-Za-z0-9_]/.test(prev)) return null;
    const m = EVERYONE.exec(src);
    return m ? { node: { type: "mention", kind: m[1] as "everyone" | "here" }, length: m[0].length } : null;
  },
  inlineRule(INLINE_CODE, (m) => ({ type: "inlineCode", content: m[2].replace(/^ (.*) $/s, "$1") })),
  inlineRule(STRONG_EM, (m, st) => ({ type: "em", children: [{ type: "strong", children: parseInline(m[1], st) }] })),
  inlineRule(STRONG, (m, st) => ({ type: "strong", children: parseInline(m[1], st) })),
  inlineRule(UNDERLINE, (m, st) => ({ type: "u", children: parseInline(m[1], st) })),
  inlineRule(EM_STAR, (m, st) => ({ type: "em", children: parseInline(m[1], st) })),
  (src, st, _ls, prev) => {
    if (prev && /[A-Za-z0-9]/.test(prev)) return null;
    const m = EM_UNDERSCORE.exec(src);
    return m ? { node: { type: "em", children: parseInline(m[1], st) }, length: m[0].length } : null;
  },
  inlineRule(STRIKE, (m, st) => ({ type: "s", children: parseInline(m[1], st) })),
  inlineRule(SPOILER, (m, st) => ({ type: "spoiler", children: parseInline(m[1], st) })),
  inlineRule(TEXT, (m) => ({ type: "text", content: m[0] })),
];

function parseNodes(src: string, st: State): MdNode[] {
  const out: MdNode[] = [];
  let pos = 0;
  while (pos < src.length) {
    const rest = src.slice(pos);
    const lineStart = pos === 0 || src[pos - 1] === "\n";
    const prev = pos > 0 ? src[pos - 1] : "";
    let matched: Match = null;
    for (const rule of rules) {
      matched = rule(rest, st, lineStart, prev);
      if (matched && matched.length > 0) break;
      matched = null;
    }
    if (!matched) {
      matched = { node: { type: "text", content: rest[0] }, length: 1 };
    }
    const nodes = Array.isArray(matched.node) ? matched.node : [matched.node];
    for (const n of nodes) {
      const last = out[out.length - 1];
      if (n.type === "text" && last?.type === "text") last.content += n.content;
      else out.push(n);
    }
    pos += matched.length;
  }
  return out;
}

function parseInline(src: string, st: State): MdNode[] {
  return parseNodes(src, { ...st, blocks: false });
}

export function parseMarkdown(src: string, opts: Partial<ParseOptions> = {}): MdNode[] {
  return parseNodes(src, { blocks: opts.blocks ?? true, maskedLinks: opts.maskedLinks ?? true, inQuote: false });
}

// ------------------------------------------------------------------ rendering

export interface RenderContext {
  mentions: MentionContext;
  format: FormatOptions;
  revealSpoilers: boolean;
  /** The current message's attachments by filename (for attachment:// references). */
  files?: Record<string, Attachment>;
}

const HASH_ICON =
  '<svg class="channel-icon" aria-hidden="true" role="img" width="16" height="16" fill="none" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M10.99 3.16A1 1 0 1 0 9 2.84L8.15 8H4a1 1 0 0 0 0 2h3.82l-.67 4H3a1 1 0 1 0 0 2h3.82l-.8 4.84a1 1 0 0 0 1.97.32L8.85 16h4.97l-.8 4.84a1 1 0 0 0 1.97.32l.86-5.16H20a1 1 0 1 0 0-2h-3.82l.67-4H21a1 1 0 1 0 0-2h-3.82l.8-4.84a1 1 0 1 0-1.97-.32L15.15 8h-4.97l.8-4.84ZM14.15 14l.67-4H9.85l-.67 4h4.97Z" clip-rule="evenodd"></path></svg>';

function mentionHtml(n: Extract<MdNode, { type: "mention" }>, ctx: RenderContext): string {
  const m = ctx.mentions;
  switch (n.kind) {
    case "user": {
      const u = m.users?.[n.id!];
      return `<span class="mention">@${esc(u?.name ?? "unknown-user")}</span>`;
    }
    case "role": {
      const r = m.roles?.[n.id!];
      // Colour 0 means the role has no colour: Discord shows a normal mention.
      const color = r?.color === 0 || r?.color === "#000000" ? undefined : cssColor(r?.color);
      const style = color && withAlpha(color, 0.1) ? ` style="color:${color};background-color:${withAlpha(color, 0.1)}"` : "";
      return `<span class="mention"${style}>@${esc(r?.name ?? "deleted-role")}</span>`;
    }
    case "channel": {
      const c = m.channels?.[n.id!];
      return `<span class="mention channel-mention"><span class="nowrap">⁠${HASH_ICON}</span>${esc(c?.name ?? "unknown")}</span>`;
    }
    default:
      return `<span class="mention">@${n.kind}</span>`;
  }
}

function renderText(content: string): string {
  return emojifyText(content).html;
}

export function renderNodes(nodes: MdNode[], ctx: RenderContext, jumbo = false): string {
  return nodes.map((n) => renderNode(n, ctx, jumbo)).join("");
}

function renderNode(n: MdNode, ctx: RenderContext, jumbo: boolean): string {
  switch (n.type) {
    case "text": {
      const html = renderText(n.content);
      return jumbo ? html.replace(/class="emoji-container"/g, 'class="emoji-container jumbo"') : `<span>${html}</span>`;
    }
    case "strong":
      return `<strong>${renderNodes(n.children, ctx)}</strong>`;
    case "em":
      return `<em>${renderNodes(n.children, ctx)}</em>`;
    case "u":
      return `<u>${renderNodes(n.children, ctx)}</u>`;
    case "s":
      return `<s>${renderNodes(n.children, ctx)}</s>`;
    case "spoiler":
      return `<span class="spoiler${ctx.revealSpoilers ? " revealed" : ""}"><span class="spoiler-inner">${renderNodes(n.children, ctx)}</span></span>`;
    case "inlineCode":
      return `<code class="inline">${esc(n.content)}</code>`;
    case "codeBlock":
      return `<pre><div class="code-container"><code class="code-block">${highlight(n.content, n.lang)}</code></div></pre>`;
    case "blockQuote":
      return `<div class="blockquote-container"><div class="blockquote-divider"></div><blockquote>${renderNodes(n.children, ctx)}</blockquote></div>`;
    case "heading":
      return `<h${n.level}>${renderNodes(n.children, ctx)}</h${n.level}>`;
    case "subtext":
      return `<small>${renderNodes(n.children, ctx)}</small>`;
    case "list": {
      const tag = n.ordered ? "ol" : "ul";
      const start = n.ordered && n.start !== 1 ? ` start="${n.start}"` : "";
      const items = n.items.map((it) => `<li>${renderNodes(it, ctx)}</li>`).join("");
      return `<${tag}${start}>${items}</${tag}>`;
    }
    case "link":
      return `<a class="anchor" href="${esc(n.target)}">${renderNodes(n.children, ctx)}</a>`;
    case "url":
      return `<a class="anchor" href="${esc(n.target)}"><span>${esc(n.target)}</span></a>`;
    case "mention":
      return mentionHtml(n, ctx);
    case "command":
      return `<span class="mention command-mention">/${esc(n.name)}</span>`;
    case "timestamp": {
      const date = new Date(n.unix * 1000);
      return `<span class="md-timestamp">${esc(formatMarkdownTimestamp(date, n.style, ctx.format))}</span>`;
    }
    case "customEmoji":
      return emojiImg(customEmojiUrl(n.id, n.animated, ctx.mentions.emojis), `:${n.name}:`, jumbo ? "jumbo" : "");
  }
}

/** True if the nodes are only emoji and whitespace (max 30), which Discord renders large. */
export function isEmojiOnly(nodes: MdNode[]): boolean {
  let count = 0;
  for (const n of nodes) {
    if (n.type === "customEmoji") count++;
    else if (n.type === "text") {
      const { html, count: c } = emojifyText(n.content);
      count += c;
      const rest = html.replace(/<span class="emoji-container"><img [^>]*><\/span>/g, "");
      if (rest.trim() !== "") return false;
    } else return false;
  }
  return count > 0 && count <= 30;
}

export function renderMarkdown(src: string, ctx: RenderContext, opts: Partial<ParseOptions> & { allowJumbo?: boolean } = {}): string {
  const nodes = parseMarkdown(src, opts);
  const jumbo = opts.allowJumbo === true && isEmojiOnly(nodes);
  return renderNodes(nodes, ctx, jumbo);
}
