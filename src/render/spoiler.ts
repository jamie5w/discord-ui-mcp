/**
 * Spoilered media, files and containers, as measured in Discord: the content sits in a box with
 * the spoiler background and a centred "Spoiler" pill. Images, thumbnails, file attachments, text
 * previews and containers are blurred; the Components V2 File component is hidden outright.
 * Revealed, the box keeps its corners and a faint background, without the pill or the blur.
 */
import type { Attachment } from "../types.js";
import { AttachmentFlags } from "../types.js";

export type SpoilerMode = "blur" | "hide";

/** cls: an extra class for the box ("stretch" fills the width, as Discord's container spoilers do). */
export function spoilerBox(inner: string, revealed: boolean, mode: SpoilerMode = "blur", cls = ""): string {
  const box = `spoiler-box${cls ? " " + cls : ""}`;
  if (revealed) return `<div class="${box} revealed"><div class="spoiler-content">${inner}</div></div>`;
  return `<div class="${box}"><div class="spoiler-warning">Spoiler</div><div class="spoiler-content ${mode}">${inner}</div></div>`;
}

/**
 * An attachment is a spoiler when its filename starts with SPOILER_ (the upload convention), when
 * it is uploaded with is_spoiler, or when its flags have IS_SPOILER (the attachment object).
 */
export function isSpoilerAttachment(a: Attachment): boolean {
  return !!(a.is_spoiler || ((a.flags ?? 0) & AttachmentFlags.IsSpoiler) !== 0 || a.filename.startsWith("SPOILER_"));
}
