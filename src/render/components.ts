import { ComponentType, ButtonStyle, type Component, type MentionContext } from "../types.js";
import { esc, cssColor } from "./util.js";
import { partialEmojiUrl } from "./emoji.js";
import { renderMarkdown, type RenderContext } from "./markdown.js";
import { renderGallery } from "./gallery.js";
import { renderFileCard } from "./files.js";

const LAUNCH_ICON =
  '<svg class="launch-icon" aria-hidden="true" role="img" width="16" height="16" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M15 2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 1 1-2 0V4.41l-4.3 4.3a1 1 0 1 1-1.4-1.42L19.58 3H16a1 1 0 0 1-1-1Z"></path><path fill="currentColor" d="M5 2a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-6a1 1 0 1 0-2 0v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6a1 1 0 1 0 0-2H5Z"></path></svg>';

const CHEVRON =
  '<svg aria-hidden="true" role="img" width="18" height="18" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M5.3 9.3a1 1 0 0 1 1.4 0l5.3 5.29 5.3-5.3a1 1 0 1 1 1.4 1.42l-6 6a1 1 0 0 1-1.4 0l-6-6a1 1 0 0 1 0-1.42Z"></path></svg>';

const STYLE_CLASS: Record<number, string> = {
  [ButtonStyle.Primary]: "primary",
  [ButtonStyle.Secondary]: "secondary",
  [ButtonStyle.Success]: "success",
  [ButtonStyle.Danger]: "danger",
  [ButtonStyle.Link]: "secondary",
  [ButtonStyle.Premium]: "primary",
};

export function renderButton(b: Component, mentions: MentionContext): string {
  const cls = STYLE_CLASS[b.style ?? 1] ?? "secondary";
  const emojiUrl = b.emoji ? partialEmojiUrl(b.emoji, mentions.emojis) : undefined;
  const label = b.style === ButtonStyle.Premium && !b.label ? "Premium" : b.label;
  const hasLabel = !!label;
  const emoji = emojiUrl
    ? `<img class="button-emoji${hasLabel ? " with-label" : ""}" src="${esc(emojiUrl)}" alt="${esc(b.emoji?.name ?? "")}">`
    : "";
  const labelHtml = hasLabel ? `<div class="label">${esc(label!)}</div>` : "";
  const launch = b.style === ButtonStyle.Link ? LAUNCH_ICON : "";
  return `<div class="button ${cls}${b.disabled ? " disabled" : ""}"><div class="contents${!hasLabel && emoji ? " emoji-only" : ""}"><div class="content">${emoji}${labelHtml}${launch}</div></div></div>`;
}

function renderSelect(s: Component, mentions: MentionContext): string {
  const disabled = s.disabled ? " disabled" : "";
  if (s.type === ComponentType.StringSelect) {
    const selected = (s.options ?? []).filter((o) => o.default);
    let inner: string;
    if (selected.length === 0) {
      inner = `<span class="placeholder">${esc(s.placeholder ?? "Make a selection")}</span>`;
    } else if (selected.length === 1) {
      const o = selected[0];
      const url = o.emoji ? partialEmojiUrl(o.emoji, mentions.emojis) : undefined;
      inner = `<div class="value"><div class="option">${url ? `<img src="${esc(url)}" alt="">` : ""}<span class="option-label">${esc(o.label)}</span></div></div>`;
    } else {
      inner = `<div class="value"><span class="option-label">${esc(selected.map((o) => o.label).join(", "))}</span></div>`;
    }
    return `<div class="select${disabled}">${inner}<div class="icons">${CHEVRON}</div></div>`;
  }
  // User, role, mentionable and channel selects are searchable.
  const placeholder = s.placeholder ?? "Make a selection";
  return `<div class="select searchable${disabled}"><div class="search"><span class="search-placeholder">${esc(placeholder)}</span></div><div class="icons">${CHEVRON}</div></div>`;
}

function renderActionRow(row: Component, mentions: MentionContext): string {
  const items = (row.components ?? []).map((c) => {
    if (c.type === ComponentType.Button) return renderButton(c, mentions);
    if (c.type >= ComponentType.StringSelect && c.type <= ComponentType.ChannelSelect && c.type !== ComponentType.TextInput)
      return renderSelect(c, mentions);
    return "";
  });
  return `<div class="action-row">${items.join("")}</div>`;
}

/** Legacy (non-V2) message components: action rows only. */
export function renderLegacyComponents(components: Component[], mentions: MentionContext): string {
  const rows = components.filter((c) => c.type === ComponentType.ActionRow).map((r) => renderActionRow(r, mentions));
  return rows.length ? `<div class="components">${rows.join("")}</div>` : "";
}

// -------------------------------------------------------------- Components V2

function mediaUrl(url: string | undefined, ctx: RenderContext): string {
  if (!url) return "";
  if (url.startsWith("attachment://")) {
    const name = url.slice("attachment://".length);
    return ctx.mentions.attachments?.[name] ?? ctx.files?.[name]?.url ?? url;
  }
  return url;
}

function renderV2(c: Component, ctx: RenderContext): string {
  switch (c.type) {
    case ComponentType.TextDisplay:
      return `<div class="markup v2-text">${renderMarkdown(c.content ?? "", ctx)}</div>`;
    case ComponentType.ActionRow:
      return renderActionRow(c, ctx.mentions);
    case ComponentType.Section: {
      const acc = c.accessory;
      let accessory = "";
      if (acc?.type === ComponentType.Button) {
        accessory = `<div class="v2-accessory button-accessory">${renderButton(acc, ctx.mentions)}</div>`;
      } else if (acc?.type === ComponentType.Thumbnail) {
        accessory = `<div class="v2-accessory">${renderThumbnail(acc, ctx)}</div>`;
      }
      const texts = (c.components ?? []).map((t) => renderV2(t, ctx)).join("");
      return `<div class="v2-section"><div class="v2-section-body">${accessory}<div class="v2-text-children">${texts}</div><div class="sizer" style="width:300px"></div></div></div>`;
    }
    case ComponentType.Thumbnail:
      return renderThumbnail(c, ctx);
    case ComponentType.MediaGallery:
      return `<div>${renderGallery(
        (c.items ?? []).map((i) => ({ url: mediaUrl(i.media?.url, ctx), description: i.description, spoiler: i.spoiler })),
        600,
      )}</div>`;
    case ComponentType.Separator: {
      const large = c.spacing === 2 ? " large" : "";
      const divider = c.divider === false ? "" : " divider";
      return `<div class="v2-separator${large}${divider}"></div>`;
    }
    case ComponentType.File: {
      const url = c.file?.url ?? "";
      const name = url.startsWith("attachment://") ? url.slice("attachment://".length) : decodeURIComponent(url.split("/").pop()?.split("?")[0] ?? "file");
      const att = ctx.files?.[name];
      const size = typeof c.size === "number" ? c.size : att?.size;
      return renderFileCard(typeof c.name === "string" ? c.name : name, size);
    }
    case ComponentType.Container: {
      const accent = cssColor(c.accent_color ?? undefined);
      const children = (c.components ?? []).map((k) => renderV2(k, ctx)).join("");
      return `<div class="v2-container${accent ? " accent" : ""}${c.spoiler ? " spoiler" : ""}"${accent ? ` style="--accent:${accent}"` : ""}>${children}</div>`;
    }
    default:
      return "";
  }
}

function renderThumbnail(c: Component, ctx: RenderContext): string {
  const url = mediaUrl(c.media?.url, ctx);
  const w = c.media?.width;
  const h = c.media?.height;
  const square = !w || !h || w === h;
  return `<div class="v2-thumbnail${square ? " square" : ""}"><img src="${esc(url)}" alt="${esc(c.description ?? "")}"></div>`;
}

export function renderComponentsV2(components: Component[], ctx: RenderContext): string {
  return `<div class="v2">${components.map((c) => renderV2(c, ctx)).join("")}</div>`;
}
