import { ComponentType, ButtonStyle, MenuActionItemStyle, ThumbnailSize, type Component, type MentionContext } from "../types.js";
import { esc, cssColor, defaultAvatarUrl } from "./util.js";
import { partialEmojiUrl } from "./emoji.js";
import { renderMarkdown, type RenderContext } from "./markdown.js";
import { renderGallery } from "./gallery.js";
import { renderFileCard } from "./files.js";
import { spoilerBox } from "./spoiler.js";

const LAUNCH_ICON =
  '<svg class="launch-icon" aria-hidden="true" role="img" width="16" height="16" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M15 2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 1 1-2 0V4.41l-4.3 4.3a1 1 0 1 1-1.4-1.42L19.58 3H16a1 1 0 0 1-1-1Z"></path><path fill="currentColor" d="M5 2a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-6a1 1 0 1 0-2 0v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6a1 1 0 1 0 0-2H5Z"></path></svg>';

const CHEVRON =
  '<svg aria-hidden="true" role="img" width="18" height="18" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M5.3 9.3a1 1 0 0 1 1.4 0l5.3 5.29 5.3-5.3a1 1 0 1 1 1.4 1.42l-6 6a1 1 0 0 1-1.4 0l-6-6a1 1 0 0 1 0-1.42Z"></path></svg>';

const DOTS_ICON =
  '<svg class="overflow-icon" aria-hidden="true" role="img" width="16" height="16" fill="none" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M4 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10-2a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"></path></svg>';
const ARROW_UP_RIGHT =
  '<svg aria-hidden="true" role="img" width="20" height="20" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5a1 1 0 0 0 0 2h7.59L5.29 17.3a1 1 0 1 0 1.42 1.4L17 8.42V16a1 1 0 1 0 2 0V6a1 1 0 0 0-1-1H8Z"></path></svg>';
// Discord's collapsible and colour picker chevron (a larger path than the select chevron).
const CHEVRON_WIDE =
  '<svg aria-hidden="true" role="img" width="20" height="20" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M3.3 8.3a1 1 0 0 1 1.4 0l7.3 7.29 7.3-7.3a1 1 0 1 1 1.4 1.42l-8 8a1 1 0 0 1-1.4 0l-8-8a1 1 0 0 1 0-1.42Z"></path></svg>';
const CLEAR_CIRCLE =
  '<svg aria-hidden="true" role="img" width="16" height="16" fill="none" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M12 23a11 11 0 1 0 0-22 11 11 0 0 0 0 22Zm4.7-15.7a1 1 0 0 0-1.4 0L12 10.58l-3.3-3.3a1 1 0 0 0-1.4 1.42L10.58 12l-3.3 3.3a1 1 0 1 0 1.42 1.4L12 13.42l3.3 3.3a1 1 0 0 0 1.4-1.42L13.42 12l3.3-3.3a1 1 0 0 0 0-1.4Z" clip-rule="evenodd"></path></svg>';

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

const CLEAR_ICON =
  '<svg aria-hidden="true" role="img" width="16" height="16" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M17.3 18.7a1 1 0 0 0 1.4-1.4L13.42 12l5.3-5.3a1 1 0 0 0-1.42-1.4L12 10.58l-5.3-5.3a1 1 0 0 0-1.4 1.42L10.58 12l-5.3 5.3a1 1 0 1 0 1.42 1.4L12 13.42l5.3 5.3Z"></path></svg>';
const ROLE_PATH =
  "M20.3 5.41h-.39c-.84 0-1.52-.65-1.52-1.46v-.3c0-.9-.77-1.65-1.71-1.65H7.31c-.94 0-1.71.74-1.71 1.65v.3c0 .81-.68 1.46-1.52 1.46H3.7c-.94 0-1.7.73-1.7 1.64v3.52l.01.49c.05 3.11.94 4.69 2.92 6.63C6.72 19.46 11.58 22 11.99 22c.41 0 5.27-2.54 7.06-4.31 1.98-1.95 2.92-3.53 2.92-6.63L22 7.05c0-.9-.76-1.64-1.7-1.64Zm-8.32.03a3.15 3.15 0 1 1-.01 6.3 3.15 3.15 0 0 1 .01-6.3Zm4.52 11.67c-.97.68-2.86 1.62-3.87 2.11-.42.2-.91.2-1.33 0a40.17 40.17 0 0 1-3.82-2.1.87.87 0 0 1-.37-.85c.42-2.69 2.46-3.21 4.89-3.21 2.43 0 4.4.68 4.87 3.08a.97.97 0 0 1-.38.98l.01-.01Z";
const HASH_PATH =
  "M10.99 3.16A1 1 0 1 0 9 2.84L8.15 8H4a1 1 0 0 0 0 2h3.82l-.67 4H3a1 1 0 1 0 0 2h3.82l-.8 4.84a1 1 0 0 0 1.97.32L8.85 16h4.97l-.8 4.84a1 1 0 0 0 1.97.32l.86-5.16H20a1 1 0 1 0 0-2h-3.82l.67-4H21a1 1 0 1 0 0-2h-3.82l.8-4.84a1 1 0 1 0-1.97-.32L15.15 8h-4.97l.8-4.84ZM14.15 14l.67-4H9.85l-.67 4h4.97Z";

/** Icon and name for one default value of a user, role, mentionable or channel select. */
function defaultValueParts(v: { id: string; type: string }, size: number, mentions: MentionContext): { icon: string; name: string } {
  if (v.type === "role") {
    const r = mentions.roles?.[v.id];
    const color = r?.color === 0 ? undefined : cssColor(r?.color);
    return {
      icon: `<svg aria-hidden="true" width="${size}" height="${size}" fill="none" viewBox="0 0 24 24"><path fill="${esc(color ?? "currentColor")}" d="${ROLE_PATH}"/></svg>`,
      name: r?.name ?? "deleted-role",
    };
  }
  if (v.type === "channel") {
    return {
      icon: `<svg aria-hidden="true" width="${size}" height="${size}" fill="none" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="${HASH_PATH}"/></svg>`,
      name: mentions.channels?.[v.id]?.name ?? "unknown",
    };
  }
  const u = mentions.users?.[v.id];
  return {
    icon: `<img class="select-avatar" width="${size}" height="${size}" src="${esc(u?.avatar_url ?? defaultAvatarUrl(v.id))}" alt="">`,
    name: u?.name ?? "unknown-user",
  };
}

/**
 * A select menu. In a modal (inModal), an empty multi-select of users, roles or channels shows its
 * placeholder in the search input of the multi layout, as Discord's modal form selects do.
 */
export function renderSelect(s: Component, mentions: MentionContext, inModal = false): string {
  const disabled = s.disabled ? " disabled" : "";
  const multi = (s.max_values ?? 1) > 1;
  if (s.type === ComponentType.StringSelect) {
    const selected = (s.options ?? []).filter((o) => o.default);
    const emojiOf = (o: (typeof selected)[number]) => (o.emoji ? partialEmojiUrl(o.emoji, mentions.emojis) : undefined);
    let inner: string;
    if (selected.length === 0) {
      inner = `<span class="placeholder">${esc(s.placeholder ?? "Make a selection")}</span>`;
    } else if (multi || selected.length > 1) {
      // Multi-selects show each chosen option as a tag.
      const tags = selected.map((o) => {
        const url = emojiOf(o);
        return `<div class="tag">${url ? `<img src="${esc(url)}" alt="">` : ""}<span class="tag-label">${esc(o.label)}</span></div>`;
      });
      inner = `<div class="value"><div class="option"><div class="tags">${tags.join("")}</div></div></div>`;
    } else {
      const o = selected[0];
      const url = emojiOf(o);
      inner = `<div class="value"><div class="option">${url ? `<img src="${esc(url)}" alt="">` : ""}<span class="option-label">${esc(o.label)}</span></div></div>`;
    }
    return `<div class="select${disabled}">${inner}<div class="icons">${CHEVRON}</div></div>`;
  }

  // User, role, mentionable and channel selects are searchable.
  const values = (s.default_values ?? []).slice(0, Math.max(1, s.max_values ?? 1));
  if (values.length === 0 && inModal && multi) {
    return (
      `<div class="select searchable multi${disabled}"><div class="search"><div class="pills-value">` +
      `<span class="pills-placeholder">${esc(s.placeholder ?? "Make a selection")}</span></div></div><div class="icons">${CHEVRON}</div></div>`
    );
  }
  if (values.length === 0) {
    const placeholder = s.placeholder ?? "Make a selection";
    return `<div class="select searchable${disabled}"><div class="search"><span class="search-placeholder">${esc(placeholder)}</span></div><div class="icons">${CHEVRON}</div></div>`;
  }
  if (multi) {
    // Pills, followed by the (empty) search input, which wraps to a new line when it does not fit.
    const pills = values.map((v) => {
      const { icon, name } = defaultValueParts(v, 16, mentions);
      // Same structure as Discord (a button around a grid): it decides the pill's baseline, and so
      // where the search input after the pills sits.
      return (
        `<li class="pill-item"><button class="pill-btn" tabindex="-1"><div class="pill"><div class="pill-name">${esc(name)}</div>` +
        `<div class="pill-prefix"><div class="pill-icon">${icon}</div></div>${CLEAR_ICON.replace("<svg ", '<svg class="pill-remove" ')}</div></button></li>`
      );
    });
    return (
      `<div class="select searchable multi${disabled}"><div class="search"><div class="pills-value"><ul class="pills">${pills.join("")}</ul>` +
      `<input class="pills-input" tabindex="-1" aria-hidden="true"></div></div><div class="icons">${CHEVRON}</div></div>`
    );
  }
  const { icon, name } = defaultValueParts(values[0], 24, mentions);
  return (
    `<div class="select searchable has-value${disabled}"><div class="search"><div class="value"><div class="value-icon">${icon}</div>` +
    `<span class="value-text">${esc(name)}</span></div></div><div class="icons">${CLEAR_ICON.replace("<svg ", '<svg class="clear" ')}${CHEVRON}</div></div>`
  );
}

/** One Menu Action Item (type 26) in an opened Overflow Menu. */
function renderMenuItem(item: Component, mentions: MentionContext): string {
  const style = item.style ?? MenuActionItemStyle.Default;
  const emojiUrl = item.emoji ? partialEmojiUrl(item.emoji, mentions.emojis) : undefined;
  const emoji = emojiUrl ? `<div class="menu-icon left"><img src="${esc(emojiUrl)}" alt="${esc(item.emoji?.name ?? "")}"></div>` : "";
  const desc = item.description ? `<div class="menu-item-desc">${esc(String(item.description))}</div>` : "";
  const link = style === MenuActionItemStyle.Link ? `<div class="menu-icon right">${ARROW_UP_RIGHT}</div>` : "";
  const cls = ["menu-item", style === MenuActionItemStyle.Danger && "danger", item.disabled && "disabled"].filter(Boolean).join(" ");
  return `<div class="${cls}">${emoji}<div class="menu-item-text"><div class="menu-item-label">${esc(item.label ?? "")}</div>${desc}</div>${link}</div>`;
}

/**
 * An Overflow Menu (type 25): a square secondary button with a "more" icon. With the display-only
 * `open: true` its menu is drawn too; MESSAGE_LAYOUT_SCRIPT moves it out of any clipping parent.
 */
export function renderOverflowMenu(c: Component, mentions: MentionContext): string {
  const button = `<div class="button secondary overflow"><div class="contents emoji-only"><div class="content">${DOTS_ICON}</div></div></div>`;
  let popout = "";
  if (c.open) {
    const groups = (c.groups ?? []).map((g) => {
      const label = g.label ? `<div class="menu-group-label">${esc(g.label)}</div>` : "";
      return `<div class="menu-group">${label}${(g.components ?? []).map((i) => renderMenuItem(i, mentions)).join("")}</div>`;
    });
    popout = `<div class="overflow-popout"><div class="menu-scroller">${groups.join('<div class="menu-separator"></div>')}</div></div>`;
  }
  return `<div class="overflow-menu">${button}${popout}</div>`;
}

function renderActionRow(row: Component, mentions: MentionContext): string {
  const items = (row.components ?? []).map((c) => {
    if (c.type === ComponentType.Button) return renderButton(c, mentions);
    if (c.type === ComponentType.OverflowMenu) return renderOverflowMenu(c, mentions);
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

function renderV2(c: Component, ctx: RenderContext, inContainer = false): string {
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
      } else if (acc?.type === ComponentType.OverflowMenu) {
        accessory = `<div class="v2-accessory button-accessory">${renderOverflowMenu(acc, ctx.mentions)}</div>`;
      } else if (acc?.type === ComponentType.Thumbnail) {
        accessory = `<div class="v2-accessory">${renderThumbnail(acc, ctx)}</div>`;
      }
      const texts = (c.components ?? []).map((t) => renderV2(t, ctx)).join("");
      return `<div class="v2-section"><div class="v2-section-body">${accessory}<div class="v2-text-children">${texts}</div><div class="sizer section-sizer"></div></div></div>`;
    }
    case ComponentType.Thumbnail:
      return renderThumbnail(c, ctx);
    case ComponentType.MediaGallery:
      return `<div>${renderGallery(
        (c.items ?? []).map((i) => ({ url: mediaUrl(i.media?.url, ctx), description: i.description, spoiler: i.spoiler })),
        600,
        ctx.revealSpoilers,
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
      const card = renderFileCard(typeof c.name === "string" ? c.name : name, size);
      return c.spoiler ? spoilerBox(card, ctx.revealSpoilers, "hide") : card;
    }
    case ComponentType.Collapsible:
      return renderCollapsible(c, ctx, inContainer);
    case ComponentType.Container: {
      const accent = cssColor(c.accent_color ?? undefined);
      const children = (c.components ?? []).map((k) => renderV2(k, ctx, true)).join("");
      const box = `<div class="v2-container${accent ? " accent" : ""}"${accent ? ` style="--accent:${accent}"` : ""}>${children}</div>`;
      return c.spoiler ? spoilerBox(box, ctx.revealSpoilers, "blur", "stretch") : box;
    }
    default:
      return "";
  }
}

const THUMBNAIL_SIZE_CLASS: Record<number, string> = {
  [ThumbnailSize.LargeResponsive]: "large responsive",
  [ThumbnailSize.Large]: "large",
  [ThumbnailSize.MediumResponsive]: "medium responsive",
  [ThumbnailSize.Medium]: "medium",
  [ThumbnailSize.Small]: "small",
};

function renderThumbnail(c: Component, ctx: RenderContext): string {
  const url = mediaUrl(c.media?.url, ctx);
  const w = c.media?.width;
  const h = c.media?.height;
  const square = !w || !h || w === h;
  const img = `<img src="${esc(url)}" alt="${esc(c.description ?? "")}">`;
  const size = THUMBNAIL_SIZE_CLASS[c.size ?? 0] ?? THUMBNAIL_SIZE_CLASS[0];
  return `<div class="v2-thumbnail ${size}${square ? " square" : ""}">${c.spoiler ? spoilerBox(img, ctx.revealSpoilers) : img}</div>`;
}

/**
 * A Collapsible (type 24): items with a label, optional description and chevron, showing their
 * components when `expanded`. At the top level it is a bordered box; in a container it has none.
 */
function renderCollapsible(c: Component, ctx: RenderContext, inContainer: boolean): string {
  const items = (c.items ?? []).map((item) => {
    const expanded = item.expanded === true;
    const desc = item.description ? `<div class="collapsible-desc">${esc(item.description)}</div>` : "";
    const body = expanded ? `<div class="collapsible-body">${(item.components ?? []).map((k) => renderV2(k, ctx)).join("")}</div>` : "";
    return (
      `<div class="collapsible-item${expanded ? " expanded" : ""}"><div class="collapsible-header"><div class="collapsible-text">` +
      `<div class="collapsible-label">${esc(item.label ?? "")}</div>${desc}</div><div class="collapsible-chevron">${CHEVRON_WIDE}</div></div>${body}</div>`
    );
  });
  return `<div class="v2-collapsible ${inContainer ? "in-container" : "standalone"}">${items.join("")}<div class="sizer" style="width:600px"></div></div>`;
}

/** The field of a Color Picker (type 28) in a modal Label: a swatch and the hex value. */
export function renderColorPicker(c: Component): string {
  const value = typeof c.default === "number" && c.default >= 0 && c.default <= 0xffffff ? c.default : undefined;
  const hex = value === undefined ? "" : "#" + value.toString(16).padStart(6, "0").toUpperCase();
  const trigger =
    value === undefined
      ? '<span class="m-swatch empty"></span><div class="m-color-value placeholder">Choose a color</div>'
      : `<span class="m-swatch" style="background:${hex}"></span><div class="m-color-value">${hex}</div>`;
  const clear = value !== undefined && c.required === false ? `<div class="m-color-clear">${CLEAR_CIRCLE}</div>` : "";
  return `<div class="m-color"><div class="m-color-trigger">${trigger}</div>${clear}<div class="m-color-chevron">${CHEVRON_WIDE}</div></div>`;
}

/**
 * In-page script: sizes each section as Discord does, to its text's max-content width plus the
 * accessory and its 12px gap, rounded up (measured with 29-thumbnail-sizes).
 */
export const SECTION_LAYOUT_SCRIPT = `
for (const b of document.querySelectorAll('.v2-section-body')) {
  const t = b.querySelector('.v2-text-children');
  const acc = b.querySelector('.v2-accessory');
  const sizer = b.querySelector('.section-sizer');
  if (!t || !sizer) continue;
  t.style.width = 'max-content';
  const w = t.getBoundingClientRect().width;
  t.style.width = '';
  sizer.style.width = Math.ceil(w + (acc ? acc.getBoundingClientRect().width + 12 : 0)) + 'px';
  // Discord keeps 4px under an accessory that the text runs past.
  if (acc && t.getBoundingClientRect().height > acc.getBoundingClientRect().height) acc.style.marginBottom = '4px';
}`;

/**
 * In-page script: gives an expanded collapsible item's panel a whole-pixel height and clips the
 * rest, as Discord does. Must run after GALLERY_LAYOUT_SCRIPT, which changes the height of galleries.
 */
export const COLLAPSIBLE_LAYOUT_SCRIPT = `
for (const p of document.querySelectorAll('.collapsible-body')) {
  p.style.height = Math.round(p.getBoundingClientRect().height) + 'px';
}`;

/**
 * In-page script for opened Overflow Menus: moves each menu into its chat panel (so containers
 * don't clip it), places it 8px below its button, and grows the panel when the menu would
 * hang off the bottom.
 */
export const OVERFLOW_LAYOUT_SCRIPT = `
for (const p of document.querySelectorAll('.overflow-popout')) {
  const button = p.parentElement.querySelector('.button');
  const chat = p.closest('.chat');
  if (!button || !chat) continue;
  chat.style.position = 'relative';
  chat.appendChild(p);
  const c = chat.getBoundingClientRect();
  const b = button.getBoundingClientRect();
  const w = p.getBoundingClientRect().width;
  p.style.left = Math.max(0, Math.min(Math.ceil(b.left - c.left), c.width - w - 8)) + 'px';
  p.style.top = (b.bottom - c.top + 8) + 'px';
  const overhang = p.getBoundingClientRect().bottom + 16 - c.bottom;
  if (overhang > 0) chat.style.paddingBottom = (parseFloat(getComputedStyle(chat).paddingBottom) + overhang) + 'px';
}`;

export function renderComponentsV2(components: Component[], ctx: RenderContext): string {
  return `<div class="v2">${components.map((c) => renderV2(c, ctx)).join("")}</div>`;
}
