import { MessageFlags, type RenderMessageInput, type Attachment, type Author, type Reaction } from "../types.js";
import { esc, cssColor, defaultAvatarUrl, formatHeaderTimestamp, formatFullTimestamp } from "./util.js";
import { renderMarkdown, type RenderContext } from "./markdown.js";
import { renderEmbeds } from "./embed.js";
import { renderLegacyComponents, renderComponentsV2 } from "./components.js";
import { renderGallery } from "./gallery.js";
import { renderFileCard, renderTextPreview } from "./files.js";
import { partialEmojiUrl } from "./emoji.js";
import { spoilerBox, isSpoilerAttachment } from "./spoiler.js";

const DEFAULT_AUTHOR: Author = { name: "Bot", bot: true };

const ADD_REACTION_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 23a11 11 0 1 0 0-22 11 11 0 0 0 0 22ZM6.5 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-9.8 1.17a1 1 0 0 1 1.39.27 3.5 3.5 0 0 0 5.82 0 1 1 0 0 1 1.66 1.12 5.5 5.5 0 0 1-9.14 0 1 1 0 0 1 .27-1.4Z"/></svg>';

export function attachmentUrl(a: Attachment, ctx: RenderContext): string {
  return ctx.mentions.attachments?.[a.filename] ?? a.url ?? "";
}

export function isImageAttachment(a: Attachment): boolean {
  if (a.content_type) return a.content_type.startsWith("image/");
  return /\.(png|jpe?g|gif|webp|avif)$/i.test(a.filename);
}

function renderAttachments(atts: Attachment[], ctx: RenderContext): string {
  const images = atts.filter(isImageAttachment);
  const files = atts.filter((a) => !isImageAttachment(a));
  const parts: string[] = [];
  if (images.length) {
    const items = images.map((a) => ({
      url: attachmentUrl(a, ctx),
      description: a.description,
      spoiler: isSpoilerAttachment(a),
    }));
    parts.push(`<div>${renderGallery(items, 550, ctx.revealSpoilers)}</div>`);
  }
  if (files.length) {
    const cards = files.map((f) => {
      const card = typeof f.text === "string" ? renderTextPreview({ ...f, text: f.text }) : renderFileCard(f.filename, f.size);
      return isSpoilerAttachment(f) ? spoilerBox(card, ctx.revealSpoilers) : card;
    });
    parts.push(`<div class="attachment-files">${cards.join("")}</div>`);
  }
  return parts.join("");
}

function renderReactions(reactions: Reaction[], ctx: RenderContext): string {
  const items = reactions
    .map((r) => {
      const url = partialEmojiUrl(r.emoji, ctx.mentions.emojis);
      return `<div class="reaction${r.me ? " me" : ""}"><div class="reaction-inner">${url ? `<img src="${esc(url)}" alt="">` : ""}<div class="reaction-count">${r.count}</div></div></div>`;
    })
    .join("");
  return `<div class="reactions">${items}<div class="add-reaction">${ADD_REACTION_ICON}</div></div>`;
}

const APPS_ICON =
  '<svg class="ec-icon" aria-hidden="true" width="10" height="10" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M2.06 7.61c-.25.95.31 1.92 1.26 2.18l4.3 1.15c.94.25 1.91-.31 2.17-1.26l1.15-4.3c.25-.94-.31-1.91-1.26-2.17l-4.3-1.15c-.94-.25-1.91.31-2.17 1.26l-1.15 4.3ZM12.98 7.87a2 2 0 0 0 1.75 2.95H20a2 2 0 0 0 1.76-2.95l-2.63-4.83a2 2 0 0 0-3.51 0l-2.63 4.83ZM5.86 13.27a.89.89 0 0 1 1.28 0l.75.77a.9.9 0 0 0 .54.26l1.06.12c.5.06.85.52.8 1.02l-.13 1.08c-.02.2.03.42.14.6l.56.92c.27.43.14 1-.28 1.26l-.9.58a.92.92 0 0 0-.37.48l-.36 1.02a.9.9 0 0 1-1.15.57l-1-.36a.89.89 0 0 0-.6 0l-1 .36a.9.9 0 0 1-1.15-.57l-.36-1.02a.92.92 0 0 0-.37-.48l-.9-.58a.93.93 0 0 1-.28-1.26l.56-.93c.11-.17.16-.38.14-.59l-.12-1.08c-.06-.5.3-.96.8-1.02l1.05-.12a.9.9 0 0 0 .54-.26l.75-.77ZM18.52 13.71a1.1 1.1 0 0 0-2.04 0l-.46 1.24c-.19.5-.57.88-1.07 1.07l-1.24.46a1.1 1.1 0 0 0 0 2.04l1.24.46c.5.19.88.57 1.07 1.07l.46 1.24c.35.95 1.7.95 2.04 0l.46-1.24c.19-.5.57-.88 1.07-1.07l1.24-.46a1.1 1.1 0 0 0 0-2.04l-1.24-.46a1.8 1.8 0 0 1-1.07-1.07l-.46-1.24Z"/></svg>';
const EYE_ICON =
  '<svg class="eph-icon" aria-hidden="true" width="16" height="16" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M15.56 11.77c.2-.1.44.02.44.23a4 4 0 1 1-4-4c.21 0 .33.25.23.44a2.5 2.5 0 0 0 3.32 3.32Z"/><path fill="currentColor" fill-rule="evenodd" d="M22.89 11.7c.07.2.07.4 0 .6C22.27 13.9 19.1 21 12 21c-7.11 0-10.27-7.11-10.89-8.7a.83.83 0 0 1 0-.6C1.73 10.1 4.9 3 12 3c7.11 0 10.27 7.11 10.89 8.7Zm-4.5-3.62A15.11 15.11 0 0 1 20.85 12c-.38.88-1.18 2.47-2.46 3.92C16.87 17.62 14.8 19 12 19c-2.8 0-4.87-1.38-6.39-3.08A15.11 15.11 0 0 1 3.15 12c.38-.88 1.18-2.47 2.46-3.92C7.13 6.38 9.2 5 12 5c2.8 0 4.87 1.38 6.39 3.08Z" clip-rule="evenodd"/></svg>';

export function renderMessage(input: RenderMessageInput, ctx: RenderContext, groupStart: boolean): string {
  const msg = input.message;
  const author = input.author ?? DEFAULT_AUTHOR;
  const date = input.timestamp ? new Date(input.timestamp) : ctx.format.now;
  const flags = msg.flags ?? 0;
  const isV2 = (flags & MessageFlags.IsComponentsV2) !== 0;
  const suppressEmbeds = (flags & MessageFlags.SuppressEmbeds) !== 0;
  const files = Object.fromEntries((msg.attachments ?? []).map((a) => [a.filename, a]));
  const mctx: RenderContext = { ...ctx, files };

  const isEphemeral = (flags & MessageFlags.Ephemeral) !== 0;
  const interaction = input.interaction;
  if (interaction) groupStart = true;

  let command = "";
  if (interaction) {
    const user = interaction.user ?? { name: "User" };
    const color = cssColor(user.color);
    command =
      `<div class="executed-command"><img class="ec-avatar" src="${esc(user.avatar_url ?? defaultAvatarUrl(user.id))}" alt="">` +
      `<span class="ec-username"${color ? ` style="color:${color}"` : ""}>${esc(user.name)}</span> used ` +
      `<span><span class="ec-command">${APPS_ICON}${esc(interaction.name.replace(/^\//, ""))}</span></span></div>`;
  }

  let header = "";
  let avatar = "";
  if (groupStart) {
    const avatarUrl = author.avatar_url ?? defaultAvatarUrl(author.id);
    avatar = `<img class="avatar" src="${esc(avatarUrl)}" alt="">`;
    const color = cssColor(author.color);
    const tag = (author.bot ?? true) ? '<span class="bot-tag"><span class="bot-tag-text">App</span></span>' : "";
    header =
      `<h3 class="header"><span class="header-text"><span class="username"${color ? ` style="color:${color}"` : ""}>${esc(author.name)}</span>${tag}</span>` +
      `<span class="header-timestamp"><time aria-label="${esc(formatFullTimestamp(date, ctx.format))}">${esc(formatHeaderTimestamp(date, ctx.format))}</time></span></h3>`;
  }

  const edited = input.edited ? ' <span class="edited-ts"><span class="edited">(edited)</span></span>' : "";
  let content = "";
  if (!isV2 && msg.content) {
    content = `<div class="markup message-content">${renderMarkdown(msg.content, mctx, { allowJumbo: true })}${edited}</div>`;
  }

  const accessories: string[] = [];
  if (isV2) {
    if (msg.components?.length) accessories.push(`<div>${renderComponentsV2(msg.components, mctx)}</div>`);
  } else {
    // Discord's order: attachments, embeds, components.
    if (msg.attachments?.length) accessories.push(renderAttachments(msg.attachments, mctx));
    if (msg.embeds?.length && !suppressEmbeds) accessories.push(renderEmbeds(msg.embeds, mctx));
    if (msg.components?.length) accessories.push(`<div>${renderLegacyComponents(msg.components, mctx.mentions)}</div>`);
  }
  if (msg.reactions?.length) accessories.push(renderReactions(msg.reactions, mctx));
  if (isEphemeral) {
    accessories.push(`<div class="ephemeral-footer">${EYE_ICON}Only you can see this • <span class="dismiss">Dismiss message</span></div>`);
  }
  const acc = accessories.length ? `<div class="accessories">${accessories.join("")}</div>` : "";

  const cls = ["message", groupStart && "group-start", input.mentioned && "mentioned", isEphemeral && "ephemeral", command && "has-command"].filter(Boolean).join(" ");
  return `<li><div class="${cls}">${command}<div class="contents">${avatar}${header}${content}</div>${acc}</div></li>`;
}
