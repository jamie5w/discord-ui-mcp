import type { Embed } from "../types.js";
import { esc, cssColor, formatShortDateTime } from "./util.js";
import { renderMarkdown, type RenderContext } from "./markdown.js";
import { renderGallery } from "./gallery.js";

interface MergedEmbed {
  embed: Embed;
  images: string[];
}

/** Discord merges consecutive embeds that share a URL into one embed with an image gallery (max 4). */
export function mergeEmbeds(embeds: Embed[]): MergedEmbed[] {
  const out: MergedEmbed[] = [];
  for (const e of embeds) {
    const prev = out[out.length - 1];
    if (prev && e.url && prev.embed.url === e.url && e.image?.url && prev.images.length < 4 && prev.images.length > 0) {
      prev.images.push(e.image.url);
      continue;
    }
    out.push({ embed: e, images: e.image?.url ? [e.image.url] : [] });
  }
  return out;
}

/** Assigns each field its grid-column, matching Discord's inline field rows (up to 3 per row). */
function fieldColumns(fields: NonNullable<Embed["fields"]>): string[] {
  const cols: string[] = new Array(fields.length);
  let i = 0;
  while (i < fields.length) {
    if (!fields[i].inline) {
      cols[i] = "1 / 13";
      i++;
      continue;
    }
    let j = i;
    while (j < fields.length && fields[j].inline && j - i < 3) j++;
    const n = j - i;
    const span = 12 / n;
    for (let k = 0; k < n; k++) cols[i + k] = `${1 + k * span} / ${1 + (k + 1) * span}`;
    i = j;
  }
  return cols;
}

const inline = { blocks: false, maskedLinks: false } as const;

export function renderEmbed({ embed: e, images }: MergedEmbed, ctx: RenderContext): string {
  const color = cssColor(e.color ?? undefined);
  const hasMedia = images.length > 0;
  const styles: string[] = [];
  if (color) styles.push(`border-left-color:${color}`);
  if (hasMedia) styles.push("max-width:432px");
  const parts: string[] = [];

  if (e.author?.name) {
    const icon = e.author.icon_url ? `<img class="embed-author-icon" src="${esc(e.author.icon_url)}" alt="">` : "";
    const name = renderMarkdown(e.author.name, ctx, inline);
    parts.push(`<div class="embed-author embed-margin">${icon}<span class="embed-author-name">${name}</span></div>`);
  }
  if (e.title) {
    const title = renderMarkdown(e.title, ctx, inline);
    parts.push(
      e.url
        ? `<div class="embed-title embed-margin"><a href="${esc(e.url)}">${title}</a></div>`
        : `<div class="embed-title embed-margin">${title}</div>`,
    );
  }
  if (e.description) {
    parts.push(`<div class="embed-description embed-margin">${renderMarkdown(e.description, ctx)}</div>`);
  }
  if (e.fields?.length) {
    const cols = fieldColumns(e.fields);
    const fields = e.fields
      .map(
        (f, i) =>
          `<div class="embed-field" style="grid-column:${cols[i]}"><div class="embed-field-name">${renderMarkdown(f.name, ctx, inline)}</div><div class="embed-field-value">${renderMarkdown(f.value, ctx)}</div></div>`,
      )
      .join("");
    parts.push(`<div class="embed-fields embed-margin">${fields}</div>`);
  }
  if (images.length > 1) {
    parts.push(`<div class="embed-gallery">${renderGallery(images.map((url) => ({ url })), 550)}</div>`);
  } else if (images.length === 1) {
    parts.push(`<div class="embed-image"><div class="wrap"><img src="${esc(images[0])}" alt=""></div></div>`);
  }
  if (e.thumbnail?.url) {
    parts.push(`<div class="embed-thumbnail"><div class="wrap"><img src="${esc(e.thumbnail.url)}" alt=""></div></div>`);
  }
  const ts = e.timestamp ? formatShortDateTime(new Date(e.timestamp), ctx.format) : undefined;
  if (e.footer?.text || ts) {
    const icon = e.footer?.icon_url && e.footer.text ? `<img class="embed-footer-icon" src="${esc(e.footer.icon_url)}" alt="">` : "";
    const text = e.footer?.text ? esc(e.footer.text) : "";
    const sep = text && ts ? '<span class="embed-footer-separator">•</span>' : "";
    parts.push(`<div class="embed-footer embed-margin">${icon}<span class="embed-footer-text">${text}${sep}${ts ? esc(ts) : ""}</span></div>`);
  }

  const gridCls = e.thumbnail?.url ? "grid has-thumbnail" : "grid";
  return `<article class="embed markup"${styles.length ? ` style="${styles.join(";")}"` : ""}><div class="grid-container"><div class="${gridCls}">${parts.join("")}</div></div></article>`;
}

export function renderEmbeds(embeds: Embed[], ctx: RenderContext): string {
  return mergeEmbeds(embeds)
    .map((m) => renderEmbed(m, ctx))
    .join("");
}
