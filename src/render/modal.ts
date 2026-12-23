/**
 * Modals (MODAL interaction responses), as the Discord desktop/web client shows them: the
 * header with the app icon, the submission warning, the components and the Cancel/Submit
 * footer. Structure and sizes were measured from the client with test/fixtures/modals.
 */
import { ComponentType, type Component, type ModalPayload } from "../types.js";
import { esc, defaultAvatarUrl } from "./util.js";
import { renderMarkdown, type RenderContext } from "./markdown.js";
import { renderSelect, renderColorPicker } from "./components.js";

export interface ModalOptions {
  /** The app the modal belongs to: its name is in the submission warning, its icon in the header. */
  application?: { name?: string; icon_url?: string; id?: string };
  /** Fields to show in their error state, by custom_id. An empty string shows "This field is required." */
  errors?: Record<string, string>;
  /** Upload size limit in the file upload hint. Default "20 MB". */
  upload_limit?: string;
}

const CLOSE_ICON =
  '<svg aria-hidden="true" width="20" height="20" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M19.3 20.7a1 1 0 0 0 1.4-1.4L13.42 12l7.3-7.3a1 1 0 0 0-1.42-1.4L12 10.58l-7.3-7.3a1 1 0 0 0-1.4 1.42L10.58 12l-7.3 7.3a1 1 0 1 0 1.42 1.4L12 13.42l7.3 7.3Z"/></svg>';
const WARNING_ICON =
  '<svg aria-hidden="true" width="16" height="16" fill="none" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M10 3.1a2.37 2.37 0 0 1 4 0l8.71 14.75c.84 1.41-.26 3.15-2 3.15H3.29c-1.74 0-2.84-1.74-2-3.15L9.99 3.1Zm3.25 14.65a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0ZM13.06 14l.37-5.94a1 1 0 0 0-1-1.06h-.87a1 1 0 0 0-1 1.06l.38 5.94a1.06 1.06 0 0 0 2.12 0Z"/></svg>';
const UPLOAD_ICON =
  '<svg aria-hidden="true" width="20" height="20" fill="none" viewBox="0 0 24 24"><path fill="currentColor" d="M13.82 21.7c.17.05.14.3-.04.3H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4h7.5c.28 0 .5.22.5.5V5a5 5 0 0 0 5 5h2.5c.28 0 .5.22.5.5v2.3a.4.4 0 0 1-.68.27l-.2-.2a3 3 0 0 0-4.24 0l-4 4a3 3 0 0 0 0 4.25c.3.3.6.46.94.58Z"/><path fill="currentColor" d="M21.66 8c.03 0 .05-.03.04-.06a3 3 0 0 0-.58-.82l-4.24-4.24a3 3 0 0 0-.82-.58.04.04 0 0 0-.06.04V5a3 3 0 0 0 3 3h2.66ZM18.3 14.3a1 1 0 0 1 1.4 0l4 4a1 1 0 0 1-1.4 1.4L20 17.42V23a1 1 0 1 1-2 0v-5.59l-2.3 2.3a1 1 0 0 1-1.4-1.42l4-4Z"/></svg>';
// Discord draws the radio button at 40 units in a 20px box, so its 2-unit stroke is 1px.
const RADIO =
  '<svg class="m-radio" aria-hidden="true" width="20" height="20" viewBox="0 0 40 40" fill="none" shape-rendering="geometricPrecision"><circle cx="20" cy="20" r="20" class="base"/><circle cx="20" cy="20" r="20" class="fill"/><circle cx="20" cy="20" r="8" class="dot"/></svg>';
const CHECK =
  '<svg aria-hidden="true" width="18" height="18" fill="none" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M19.06 6.94a1.5 1.5 0 0 1 0 2.12l-8 8a1.5 1.5 0 0 1-2.12 0l-4-4a1.5 1.5 0 0 1 2.12-2.12L10 13.88l6.94-6.94a1.5 1.5 0 0 1 2.12 0Z"/></svg>';

const SELECTS = new Set<number>([
  ComponentType.StringSelect,
  ComponentType.UserSelect,
  ComponentType.RoleSelect,
  ComponentType.MentionableSelect,
  ComponentType.ChannelSelect,
]);

type Option = { label: string; value: string; description?: string; default?: boolean };

function option(kind: "radio" | "check", o: Option): string {
  const indicator = kind === "radio" ? RADIO : `<div class="m-check">${o.default ? CHECK : ""}</div>`;
  const desc = o.description ? `<div class="m-option-desc">${esc(o.description)}</div>` : "";
  return `<div class="m-option ${kind}${o.default ? " on" : ""}">${indicator}<span class="m-option-label">${esc(o.label)}</span>${desc}</div>`;
}

function textInput(c: Component): string {
  const placeholder = c.placeholder ? ` placeholder="${esc(c.placeholder)}"` : "";
  if (c.style === 2) {
    return `<div class="m-input-wrap"><textarea class="m-textarea" rows="3" tabindex="-1"${placeholder}>${esc(c.value ?? "")}</textarea></div>`;
  }
  return `<div class="m-input-wrap"><input class="m-input" tabindex="-1"${placeholder} value="${esc(c.value ?? "")}"></div>`;
}

function fileUpload(c: Component, limit: string): string {
  const many = (c.max_values ?? 1) > 1;
  const hint = many ? `Upload up to ${c.max_values} files under ${limit}.` : `Upload a file under ${limit}.`;
  return (
    `<div class="m-upload"><div class="m-upload-main">${UPLOAD_ICON}` +
    `<div class="m-upload-text">Drop ${many ? "files" : "file"} here or <span class="m-link">browse</span></div>` +
    `<div class="m-upload-hint">${esc(hint)}</div></div></div>`
  );
}

/** The interactive part of a Label (or a legacy action-row text input). */
function control(c: Component, ctx: RenderContext, opts: ModalOptions): string {
  if (c.type === ComponentType.TextInput) return textInput(c);
  if (SELECTS.has(c.type)) return renderSelect(c, ctx.mentions, true);
  if (c.type === ComponentType.FileUpload) return fileUpload(c, opts.upload_limit ?? "20 MB");
  if (c.type === ComponentType.RadioGroup) return `<div class="m-group">${((c.options ?? []) as Option[]).map((o) => option("radio", o)).join("")}</div>`;
  if (c.type === ComponentType.ColorPicker) return renderColorPicker(c);
  if (c.type === ComponentType.CheckboxGroup) return `<div class="m-group">${((c.options ?? []) as Option[]).map((o) => option("check", o)).join("")}</div>`;
  return "";
}

function field(label: string, description: string | undefined | null, c: Component, ctx: RenderContext, opts: ModalOptions): string {
  // A lone checkbox takes the Label's text as its own and has no header.
  if (c.type === ComponentType.Checkbox) {
    return option("check", { label, value: "", description: description ?? undefined, default: c.default === true });
  }
  const error = c.custom_id !== undefined ? opts.errors?.[c.custom_id] : undefined;
  const required = c.required ?? true;
  const marker =
    error !== undefined
      ? `<span class="m-error"><span class="m-error-sep">-</span>${esc(error || "This field is required.")}</span>`
      : required
        ? '<span class="m-required">*</span>'
        : "";
  const desc = description ? `<div class="m-description">${esc(description)}</div>` : "";
  // Discord wraps single-line text inputs (in a Label or a legacy action row) in a field with
  // 4px above it; paragraphs, selects and the other controls have no such wrapper.
  const padded = c.type === ComponentType.TextInput && c.style !== 2 ? " padded" : "";
  return `<div class="m-field${padded}"><h2 class="m-label${error !== undefined ? " error" : ""}">${esc(label)}${marker}</h2>${desc}${control(c, ctx, opts)}</div>`;
}

function component(c: Component, ctx: RenderContext, opts: ModalOptions): string {
  switch (c.type) {
    case ComponentType.TextDisplay:
      return `<div class="markup m-text">${renderMarkdown(c.content ?? "", ctx)}</div>`;
    case ComponentType.Label:
      return c.component ? field(c.label ?? "", c.description, c.component, ctx, opts) : "";
    case ComponentType.ActionRow: {
      // Deprecated, but still accepted: a text input in an action row, labelled by its own label.
      const input = c.components?.find((k) => k.type === ComponentType.TextInput);
      return input ? field(input.label ?? "", undefined, input, ctx, opts) : "";
    }
    default:
      return "";
  }
}

/** HTML of a modal (the .modal box), without the page around it. */
export function renderModalBox(modal: ModalPayload, ctx: RenderContext, opts: ModalOptions = {}): string {
  const app = opts.application ?? {};
  const icon = app.icon_url ?? defaultAvatarUrl(app.id);
  const components = (modal.components ?? []).map((c) => component(c, ctx, opts)).join("");
  return (
    `<div class="modal"><div class="m-scroller">` +
    `<header class="m-header"><div class="m-head"><div class="m-lead"><img class="m-app-icon" src="${esc(icon)}" alt=""></div>` +
    `<div class="m-main"><h1 class="m-title">${esc(modal.title ?? "")}</h1></div>` +
    `<div class="m-trail"><div class="m-close">${CLOSE_ICON}</div></div></div></header>` +
    `<div class="m-spacer-top"></div><main class="m-body">` +
    `<div class="m-warning"><div class="m-warning-icon">${WARNING_ICON}</div><div class="m-warning-text">This form will be submitted to <strong>${esc(app.name ?? "Bot")}</strong>. Do not share passwords or other sensitive information.</div></div>` +
    `<div class="m-components">${components}</div></main><div class="m-spacer-bottom"></div>` +
    `<footer class="m-footer"><div class="m-btn secondary">Cancel</div><div class="m-btn primary">Submit</div></footer>` +
    `</div></div>`
  );
}

/**
 * Grows paragraph inputs with their text, as Discord does: the text's height plus 1px, and at
 * least three lines (64px). Measured with 1-3, 4, 6 and 12 lines.
 */
export const MODAL_LAYOUT_SCRIPT = `
for (const t of document.querySelectorAll('textarea.m-textarea')) {
  t.style.height = '0px';
  t.style.height = Math.max(64, t.scrollHeight - 24 + 1) + 'px';
}
`;
