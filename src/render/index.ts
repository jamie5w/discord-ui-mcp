import type { RenderMessageInput, MentionContext, ModalPayload } from "../types.js";
import { resolveTheme, themeInfo, type ThemeInput } from "../themes.js";
import { loadFontCss } from "../fonts.js";
import { BASE_CSS, MODAL_CSS, themeCss } from "./styles.js";
import { renderModalBox, MODAL_LAYOUT_SCRIPT, type ModalOptions } from "./modal.js";
import { renderMessage } from "./message.js";
import { GALLERY_LAYOUT_SCRIPT } from "./gallery.js";
import { COLLAPSIBLE_LAYOUT_SCRIPT, OVERFLOW_LAYOUT_SCRIPT, SECTION_LAYOUT_SCRIPT } from "./components.js";
import { screenshotHtml } from "./browser.js";
import type { RenderContext } from "./markdown.js";
import { esc } from "./util.js";
import { isTextFile, loadAttachmentText } from "./files.js";
import { isImageAttachment } from "./message.js";
import { inlineLocalImages } from "./local-files.js";
import { MessageFlags } from "../types.js";

export interface RenderOptions {
  theme?: ThemeInput;
  /** Width of the rendered chat area in CSS pixels. Default 800. */
  width?: number;
  /** Device pixel ratio for the PNG. Default 1. */
  scale?: number;
  /** Vertical padding above and below the messages. Default 16. */
  padding?: number;
  /** Render without the chat background. */
  transparent?: boolean;
  /** Locale for timestamps, e.g. "en-US", "en-GB". Default "en-US". */
  locale?: string;
  /** IANA time zone for timestamps. Default "UTC". */
  time_zone?: string;
  /** ISO time treated as "now" (relative timestamps, Today/Yesterday). Default: the current time. */
  now?: string;
  /** Show every spoiler revealed: text, attachments, and V2 thumbnails, gallery items, files and containers. */
  reveal_spoilers?: boolean;
  /** Mention names, role colours, custom emoji and attachment URL lookups. */
  context?: MentionContext;
  /** Give up waiting for images after this many milliseconds. Default 15000. */
  timeout_ms?: number;
}

export interface RenderResult {
  png: Buffer;
  html: string;
  width: number;
  height: number;
  warnings: string[];
}

/** Renders the messages' HTML (theme independent) and collects warnings. */
async function buildItems(messages: RenderMessageInput[], options: RenderOptions): Promise<{ items: string; fontCss: string; warnings: string[] }> {
  const warnings: string[] = [];
  const fonts = await loadFontCss();
  if (fonts.warning) warnings.push(fonts.warning);

  const ctx: RenderContext = {
    mentions: options.context ?? {},
    format: {
      locale: options.locale ?? "en-US",
      timeZone: options.time_zone ?? "UTC",
      now: options.now ? new Date(options.now) : new Date(),
    },
    revealSpoilers: options.reveal_spoilers ?? false,
  };

  // Text attachments get Discord's text preview when their content can be read.
  messages = await Promise.all(
    messages.map(async (m) => {
      const atts = m.message.attachments;
      if (!atts?.length || ((m.message.flags ?? 0) & MessageFlags.IsComponentsV2) !== 0) return m;
      const loaded = await Promise.all(
        atts.map(async (a) => {
          if (isImageAttachment(a) || !isTextFile(a.filename) || typeof a.text === "string") return a;
          const text = await loadAttachmentText(a, ctx.mentions.attachments?.[a.filename] ?? a.url);
          return text === undefined ? a : { ...a, text };
        }),
      );
      return { ...m, message: { ...m.message, attachments: loaded } };
    }),
  );

  const items = messages.map((m, i) => {
    const prev = messages[i - 1];
    const sameAuthor = prev && (prev.author?.name ?? "Bot") === (m.author?.name ?? "Bot") && (prev.author?.id ?? "") === (m.author?.id ?? "");
    const groupStart = m.grouped === undefined ? !(i > 0 && sameAuthor) : !m.grouped;
    return renderMessage(m, ctx, groupStart);
  });
  return { items: `<ol class="messages">${items.join("")}</ol>`, fontCss: fonts.css, warnings };
}

/** Order matters: galleries need the section widths, collapsibles the gallery heights, and opened menus the final positions. */
const MESSAGE_LAYOUT_SCRIPT = SECTION_LAYOUT_SCRIPT + GALLERY_LAYOUT_SCRIPT + COLLAPSIBLE_LAYOUT_SCRIPT + OVERFLOW_LAYOUT_SCRIPT;

function page(fontCss: string, themeStyles: string, body: string, extraCss = "", layoutScript = MESSAGE_LAYOUT_SCRIPT): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>${fontCss}</style><style>${themeStyles}</style><style>${BASE_CSS}${extraCss}</style></head>
<body>${body}
<script>window.__layout = () => {${layoutScript}};</script></body></html>`;
}

export async function buildHtml(messages: RenderMessageInput[], options: RenderOptions = {}): Promise<{ html: string; warnings: string[] }> {
  const theme = resolveTheme(options.theme);
  const { items, fontCss, warnings } = await buildItems(messages, options);
  if (theme.unknownTokens.length) warnings.push(`Unknown theme tokens ignored: ${theme.unknownTokens.join(", ")}`);
  const width = options.width ?? 800;
  const padding = options.padding ?? 16;
  const html = page(
    fontCss,
    themeCss(theme.tokens),
    `<div id="root" class="chat${options.transparent ? " transparent" : ""}" style="width:${width}px;padding:${padding}px 0">${items}</div>`,
  );
  return { html, warnings };
}

export async function renderMessages(messages: RenderMessageInput[], options: RenderOptions = {}): Promise<RenderResult> {
  const { html, warnings } = await buildHtml(messages, options);
  const width = options.width ?? 800;
  const shot = await screenshotHtml(await inlineLocalImages(html), { width, scale: options.scale ?? 1, timeoutMs: options.timeout_ms ?? 15000 });
  if (shot.failedImages.length) warnings.push(`Images that failed to load: ${shot.failedImages.join(", ")}`);
  return { png: shot.png, html, width: shot.width, height: shot.height, warnings };
}

export interface MatrixOptions extends Omit<RenderOptions, "theme" | "width" | "transparent"> {
  /** Themes to compare, one panel each. Default: dark, ash, onyx, light. */
  themes?: ThemeInput[];
  /** Chat widths to compare; each width is a row of panels. Default [800]. */
  widths?: number[];
  /** Panels per row. Default: the number of themes, at most 4. */
  columns?: number;
  /** Show a label above each panel. Default true. */
  labels?: boolean;
}

export interface MatrixPanel {
  label: string;
  width: number;
}

export const MAX_PANELS = 40;

function themeLabel(theme: ThemeInput, index: number): string {
  if (typeof theme === "string") return themeInfo(theme).label;
  return `Custom ${index + 1}${theme.base ? ` (${themeInfo(theme.base).label})` : ""}`;
}

interface GridCell {
  label: string;
  sub?: string;
  width: number;
  html: string;
}

/** Lays panels out in a labelled grid (theme i is scoped to class t{i}) and screenshots it. */
async function renderGrid(
  cells: GridCell[],
  themeStyles: string,
  fontCss: string,
  opts: { columns: number; labels: boolean; scale?: number; timeout_ms?: number; extraCss?: string; layoutScript?: string },
  warnings: string[],
): Promise<RenderResult> {
  const body = cells
    .map((c) => `<div class="panel">${opts.labels ? `<div class="panel-label">${esc(c.label)}${c.sub ? ` <span class="panel-sub">· ${esc(c.sub)}</span>` : ""}</div>` : ""}${c.html}</div>`)
    .join("");
  const html = page(
    fontCss,
    themeStyles,
    `<div id="root" class="matrix" style="grid-template-columns:repeat(${opts.columns},max-content)">${body}</div>`,
    opts.extraCss,
    opts.layoutScript,
  );
  // The viewport must fit the widest row so panels don't wrap.
  const rowWidths: number[] = [];
  cells.forEach((c, k) => {
    const row = Math.floor(k / opts.columns);
    rowWidths[row] = (rowWidths[row] ?? 0) + c.width;
  });
  const viewport = Math.max(...rowWidths) + 16 * (opts.columns + 1);
  const shot = await screenshotHtml(await inlineLocalImages(html), { width: viewport, scale: opts.scale ?? 1, timeoutMs: opts.timeout_ms ?? 15000 });
  if (shot.failedImages.length) warnings.push(`Images that failed to load: ${[...new Set(shot.failedImages)].join(", ")}`);
  return { png: shot.png, html, width: shot.width, height: shot.height, warnings };
}

function resolveAll(themes: ThemeInput[], warnings: string[]): string {
  return themes
    .map((t, i) => {
      const r = resolveTheme(t);
      if (r.unknownTokens.length) warnings.push(`${themeLabel(t, i)}: unknown theme tokens ignored: ${r.unknownTokens.join(", ")}`);
      return themeCss(r.tokens, `.t${i}`);
    })
    .join("\n");
}

/** Renders the same messages in several themes and widths, as one labelled grid image. */
export async function renderMatrix(messages: RenderMessageInput[], options: MatrixOptions = {}): Promise<RenderResult & { panels: MatrixPanel[] }> {
  const themes = options.themes?.length ? options.themes : ["dark", "ash", "onyx", "light"];
  const widths = options.widths?.length ? options.widths : [800];
  if (themes.length * widths.length > MAX_PANELS) {
    throw new Error(`Too many panels: ${themes.length} themes x ${widths.length} widths. The limit is ${MAX_PANELS}.`);
  }
  const { items, fontCss, warnings } = await buildItems(messages, options);
  const styles = resolveAll(themes, warnings);
  const padding = options.padding ?? 16;
  const cells: GridCell[] = [];
  for (const width of widths) {
    themes.forEach((t, i) => {
      cells.push({
        label: themeLabel(t, i),
        sub: widths.length > 1 ? `${width}px` : undefined,
        width,
        html: `<div class="chat t${i}" style="width:${width}px;padding:${padding}px 0">${items}</div>`,
      });
    });
  }
  const columns = Math.max(1, Math.min(options.columns ?? Math.min(themes.length, 4), cells.length));
  const result = await renderGrid(cells, styles, fontCss, { columns, labels: options.labels ?? true, scale: options.scale, timeout_ms: options.timeout_ms }, warnings);
  return { ...result, panels: cells.map((c) => ({ label: c.label, width: c.width })) };
}

export interface ModalRenderOptions extends ModalOptions {
  theme?: ThemeInput;
  /** Device pixel ratio for the PNG. Default 1. */
  scale?: number;
  /** Show the modal over Discord's dimmed backdrop (default), or alone on a transparent background. */
  backdrop?: boolean;
  /** Mention names, custom emoji and default-value lookups, as for messages. */
  context?: MentionContext;
  locale?: string;
  time_zone?: string;
  now?: string;
  timeout_ms?: number;
}

/** Discord caps a modal at this height (or the window height minus 112px) and scrolls its body. */
const MODAL_MAX_HEIGHT = 800;

function modalContext(options: ModalRenderOptions): RenderContext {
  return {
    mentions: options.context ?? {},
    format: { locale: options.locale ?? "en-US", timeZone: options.time_zone ?? "UTC", now: options.now ? new Date(options.now) : new Date() },
    revealSpoilers: false,
  };
}

/** The page for a modal (the modal box, on the backdrop unless backdrop is false). */
export async function buildModalHtml(modal: ModalPayload, options: ModalRenderOptions = {}): Promise<{ html: string; warnings: string[] }> {
  const warnings: string[] = [];
  const fonts = await loadFontCss();
  if (fonts.warning) warnings.push(fonts.warning);
  const theme = resolveTheme(options.theme);
  if (theme.unknownTokens.length) warnings.push(`Unknown theme tokens ignored: ${theme.unknownTokens.join(", ")}`);
  const backdrop = options.backdrop ?? true;
  const box = renderModalBox(modal, modalContext(options), options);
  const html = page(fonts.css, themeCss(theme.tokens), `<div id="root" class="modal-stage${backdrop ? "" : " bare"}">${box}</div>`, MODAL_CSS, MODAL_LAYOUT_SCRIPT);
  return { html, warnings };
}

/** Renders a modal as Discord shows it after a MODAL interaction response. */
export async function renderModal(modal: ModalPayload, options: ModalRenderOptions = {}): Promise<RenderResult> {
  const { html, warnings } = await buildModalHtml(modal, options);
  const backdrop = options.backdrop ?? true;
  const width = 480 + (backdrop ? 80 : 0);
  const shot = await screenshotHtml(await inlineLocalImages(html), { width, scale: options.scale ?? 1, timeoutMs: options.timeout_ms ?? 15000 });
  if (shot.failedImages.length) warnings.push(`Images that failed to load: ${shot.failedImages.join(", ")}`);
  const boxHeight = shot.height - (backdrop ? 80 : 0);
  if (boxHeight > MODAL_MAX_HEIGHT) {
    warnings.push(
      `The modal is ${boxHeight}px tall. Discord limits modals to ${MODAL_MAX_HEIGHT}px (less in smaller windows) and scrolls the body, so users must scroll to see everything; this image shows it all.`,
    );
  }
  return { png: shot.png, html, width: shot.width, height: shot.height, warnings };
}

export interface ModalMatrixOptions extends Omit<ModalRenderOptions, "theme"> {
  /** Themes to compare, one panel each. Default: dark, ash, onyx, light. */
  themes?: ThemeInput[];
  /** Panels per row. Default: the number of themes, at most 4. */
  columns?: number;
  /** Show a label above each panel. Default true. */
  labels?: boolean;
}

/** Renders the same modal in several themes, as one labelled grid image. */
export async function renderModalMatrix(modal: ModalPayload, options: ModalMatrixOptions = {}): Promise<RenderResult & { panels: MatrixPanel[] }> {
  const themes = options.themes?.length ? options.themes : ["dark", "ash", "onyx", "light"];
  if (themes.length > MAX_PANELS) throw new Error(`Too many panels: ${themes.length} themes. The limit is ${MAX_PANELS}.`);
  const warnings: string[] = [];
  const fonts = await loadFontCss();
  if (fonts.warning) warnings.push(fonts.warning);
  const styles = resolveAll(themes, warnings);
  const backdrop = options.backdrop ?? true;
  const box = renderModalBox(modal, modalContext(options), options);
  const width = 480 + (backdrop ? 80 : 0);
  const cells: GridCell[] = themes.map((t, i) => ({
    label: themeLabel(t, i),
    width,
    html: `<div class="modal-stage t${i}${backdrop ? "" : " bare"}">${box}</div>`,
  }));
  const columns = Math.max(1, Math.min(options.columns ?? Math.min(themes.length, 4), cells.length));
  const result = await renderGrid(
    cells,
    styles,
    fonts.css,
    { columns, labels: options.labels ?? true, scale: options.scale, timeout_ms: options.timeout_ms, extraCss: MODAL_CSS, layoutScript: MODAL_LAYOUT_SCRIPT },
    warnings,
  );
  return { ...result, panels: cells.map((c) => ({ label: c.label, width: c.width })) };
}
