#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { MAX_PANELS, renderMatrix, renderMessages, renderModal, renderModalMatrix, type MatrixPanel, type RenderOptions, type RenderResult } from "./render/index.js";
import { closeBrowser } from "./render/browser.js";
import { validateMessage, validateModal, type ValidationResult } from "./validate.js";
import { comparePngs } from "./compare.js";
import { BUILTIN_THEMES, THEME_NAMES, TOKEN_DESCRIPTIONS, themeInfo, themeTokens, type ThemeInput } from "./themes.js";
import { PRESETS } from "./theme-presets.js";
import { fontDir, loadFontCss } from "./fonts.js";
import type { MessagePayload, ModalPayload, RenderMessageInput } from "./types.js";

const VERSION = "0.1.0";

// ------------------------------------------------------------------- schemas

const componentSchema = z
  .looseObject({
    type: z
      .number()
      .int()
      .describe(
        "Component type: 1 action row, 2 button, 3-8 selects, 4 text input, 9 section, 10 text display, 11 thumbnail, 12 media gallery, 13 file, 14 separator, 17 container, 18 label, 19 file upload, 21 radio group, 22 checkbox group, 23 checkbox",
      ),
  })
  .describe("A Discord component object, exactly as sent to the Discord API (nested components allowed).");

const embedSchema = z
  .looseObject({
    title: z.string().optional(),
    description: z.string().optional(),
    url: z.string().optional(),
    color: z.number().int().nullable().optional(),
    timestamp: z.string().optional(),
    author: z.looseObject({ name: z.string(), url: z.string().optional(), icon_url: z.string().optional() }).optional(),
    footer: z.looseObject({ text: z.string(), icon_url: z.string().optional() }).optional(),
    fields: z.array(z.looseObject({ name: z.string(), value: z.string(), inline: z.boolean().optional() })).optional(),
    thumbnail: z.looseObject({ url: z.string() }).optional(),
    image: z.looseObject({ url: z.string() }).optional(),
  })
  .describe("A Discord embed object.");

const messageSchema = z
  .looseObject({
    content: z.string().optional().describe("Message text (Discord markdown)."),
    embeds: z.array(embedSchema).optional(),
    components: z.array(componentSchema).optional(),
    attachments: z
      .array(z.looseObject({ filename: z.string(), url: z.string().optional(), size: z.number().optional(), content_type: z.string().optional(), description: z.string().optional(), spoiler: z.boolean().optional() }))
      .optional()
      .describe("Attachments. Images are shown as a gallery, other files as file cards. url is the image to display: a URL, data URL or local file path."),
    flags: z.number().int().optional().describe("Message flags, combined with |. 32768 (1<<15) = IS_COMPONENTS_V2; 64 (1<<6) = EPHEMERAL; 4 = SUPPRESS_EMBEDS."),
    reactions: z
      .array(z.looseObject({ emoji: z.looseObject({ name: z.string().optional(), id: z.string().optional() }), count: z.number().int(), me: z.boolean().optional() }))
      .optional()
      .describe("Display only (not part of a send payload): reactions under the message, e.g. [{\"emoji\": {\"name\": \"👍\"}, \"count\": 3, \"me\": true}]."),
  })
  .describe("The message payload exactly as sent to the Discord API (create message / interaction response data).");

const authorSchema = z
  .object({
    name: z.string().describe("Display name."),
    avatar_url: z.string().optional().describe("Avatar image URL. Defaults to a Discord default avatar."),
    id: z.string().optional().describe("User ID (picks the default avatar)."),
    bot: z.boolean().optional().describe("Show the APP tag next to the name. Default true, even when you set name; set false for a regular user."),
    color: z.union([z.string(), z.number()]).optional().describe("Name colour, e.g. a role colour."),
  })
  .describe("Who sent the message. Default: an app called 'Bot'. Any author is shown as an app (APP tag) unless bot is false.");

const userSchema = z.object({
  name: z.string().describe("Display name."),
  avatar_url: z.string().optional(),
  id: z.string().optional(),
  color: z.union([z.string(), z.number()]).optional().describe("Their role colour."),
});

const mentionedSchema = z
  .boolean()
  .optional()
  .describe("The viewer is mentioned (directly, by @everyone/@here, or through a role they have): Discord highlights the message.");
const interactionSchema = z
  .object({
    name: z.string().describe("Command name without the slash, e.g. ping or config set."),
    user: userSchema.optional().describe("Who used the command."),
  })
  .optional()
  .describe("The slash command this message answers: shows the 'user used /command' line above it, as on interaction responses.");

const messagesSchema = z
  .array(
    z.object({
      message: messageSchema,
      author: authorSchema.optional(),
      mentioned: mentionedSchema,
      interaction: interactionSchema,
      timestamp: z.string().optional().describe("ISO time the message was sent. Default: now."),
      edited: z.boolean().optional().describe("Show the (edited) marker."),
      grouped: z.boolean().optional().describe("Force grouping with the previous message (true) or a new header (false)."),
    }),
  )
  .min(1)
  .max(50);

// Theme names are plain strings (checked when rendering) so the long list of names appears once, in the description.
const themeSchema = z.union([
  z.string(),
  z.object({
    base: z.string().optional().describe("Theme to start from. Default dark."),
    tokens: z.record(z.string(), z.string()).optional().describe("Token overrides, e.g. {\"bg-chat\": \"#101014\"}. See list_themes for token names."),
  }),
]);

const THEME_SETS: Record<string, string[]> = {
  base: [...BUILTIN_THEMES],
  colour: Object.keys(PRESETS),
  all: THEME_NAMES,
};

const themesParam = z
  .union([themeSchema, z.array(themeSchema).min(1).max(MAX_PANELS)])
  .optional()
  .describe(
    `A theme name (${THEME_NAMES.join(", ")}), or a custom theme: {"base": name, "tokens": {...}}. ` +
      "To compare several side by side in a labelled grid, pass a list of themes or a set: base (dark, ash, onyx, light), colour (the Nitro colour themes) or all. Default dark.",
  );

const widthParam = z
  .union([z.number().int().min(200).max(4000), z.array(z.number().int().min(200).max(4000)).min(1).max(6)])
  .optional()
  .describe("Width of the chat area in CSS pixels, or a list of widths to compare (one grid row each). Default 800.");

const gridShape = {
  columns: z.number().int().min(1).max(12).optional().describe("Grid only: panels per row. Default: the number of themes, at most 4."),
  labels: z.boolean().optional().describe("Grid only: label each panel with its theme (and width). Default true."),
};

const renderOptionsShape = {
  scale: z.number().min(0.5).max(4).optional().describe("Pixel ratio of the PNG (2 for retina). Default 1."),
  padding: z.number().int().min(0).max(200).optional().describe("Space above and below the messages. Default 16."),
  transparent: z.boolean().optional().describe("Transparent background instead of the chat background."),
  locale: z.string().optional().describe("Locale for timestamps, e.g. en-US (default) or en-GB."),
  time_zone: z.string().optional().describe("IANA time zone for timestamps. Default UTC."),
  now: z.string().optional().describe("ISO time to treat as now, for relative and Today timestamps. Default: the current time."),
  reveal_spoilers: z.boolean().optional().describe("Show spoiler contents instead of hiding them."),
  context: z
    .object({
      users: z
        .record(z.string(), z.object({ name: z.string(), color: z.union([z.string(), z.number()]).optional(), avatar_url: z.string().optional().describe("Shown in select menu default values") }))
        .optional(),
      roles: z.record(z.string(), z.object({ name: z.string(), color: z.union([z.string(), z.number()]).optional() })).optional(),
      channels: z.record(z.string(), z.object({ name: z.string() })).optional(),
      emojis: z.record(z.string(), z.string()).optional().describe("Custom emoji image URL overrides by emoji ID."),
      attachments: z.record(z.string(), z.string()).optional().describe("Maps filename (as in attachment://filename) to a URL, data URL or local file path to display."),
    })
    .optional()
    .describe("Names for <@user>, <@&role> and <#channel> mentions, and attachment:// lookups. Keys are IDs (or filenames)."),
  output_path: z
    .string()
    .optional()
    .describe("Where to save the PNG, e.g. a previews folder in the project for the final version you show the user. Default: a new file in the system temp folder; the result gives the path."),
  include_html: z.boolean().optional().describe("Also return the HTML used to render (fonts omitted)."),
};

const modalSchema = z
  .looseObject({
    custom_id: z.string().describe("The modal's custom_id (1-100 characters)."),
    title: z.string().describe("Title shown at the top (max 45 characters)."),
    components: z
      .array(componentSchema)
      .describe(
        "1-5 components: Text Display (10), or Label (18) with label, optional description and one component: text input (4), " +
          "select (3, 5-8), file upload (19), radio group (21), checkbox group (22) or checkbox (23). A text input in an action row (1) still works but is deprecated.",
      ),
  })
  .describe("The modal exactly as in the data of a MODAL (type 9) interaction response.");

// ------------------------------------------------------------------ helpers

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

function issueLines(label: string, v: ValidationResult): string[] {
  const fmt = (list: { path: string; message: string }[]) => list.map((e) => `  - ${e.path ? e.path + ": " : ""}${e.message}`).join("\n");
  const lines: string[] = [];
  if (v.errors.length) lines.push(`Discord would reject ${label}:\n${fmt(v.errors)}`);
  if (v.warnings.length) lines.push(`Warnings for ${label}:\n${fmt(v.warnings)}`);
  return lines;
}

/** A theme argument as a list of themes; a set name expands to its themes. */
function themeList(theme: unknown): ThemeInput[] {
  if (theme === undefined) return ["dark"];
  if (typeof theme === "string" && THEME_SETS[theme]) return THEME_SETS[theme];
  return Array.isArray(theme) ? (theme as ThemeInput[]) : [theme as ThemeInput];
}

function widthList(width: unknown): number[] {
  if (width === undefined) return [800];
  return Array.isArray(width) ? (width as number[]) : [width as number];
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Where renders without an output_path are saved: a folder in the system temp directory. */
export const PREVIEW_DIR = process.env.DISCORD_VISUALISER_PREVIEW_DIR ?? join(tmpdir(), "discord-visualiser-mcp", "previews");

let previewCount = 0;

/** A new file name in PREVIEW_DIR, e.g. 20261218-145012-3-welcome.png. */
function previewPath(slug: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  const name = slug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "render";
  return join(PREVIEW_DIR, `${stamp}-${++previewCount}-${name}.png`);
}

// Images larger than this are returned downscaled (the full image still goes to output_path), so that
// MCP clients that cap inline images (for example at 8000px a side or a few MB) can still show them.
const MAX_RETURN_BYTES = 3_500_000;
const MAX_RETURN_SIDE = 7680;

/**
 * Renders at the requested scale, saves that to output_path, and returns the image, re-rendered at a lower
 * scale if it is too large to return inline.
 */
async function renderAndRespond(
  render: (scale: number) => Promise<RenderResult>,
  args: { scale?: number; output_path?: string; include_html?: boolean },
  summary: (r: RenderResult) => string,
  issues: string[],
  slug: string,
): Promise<{ content: Content[] }> {
  const scale = args.scale ?? 1;
  const result = await render(scale);
  const lines = [summary(result)];
  // Always save the full image, so the agent has a file to show the user once the design is final.
  const path = typeof args.output_path === "string" ? resolve(args.output_path) : previewPath(slug);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, result.png);
  lines.push(`Saved PNG to ${path}`);
  let returned = result;
  const side = Math.max(result.width, result.height) * scale;
  if (result.png.length > MAX_RETURN_BYTES || side > MAX_RETURN_SIDE) {
    const factor = Math.min(Math.sqrt(MAX_RETURN_BYTES / result.png.length), MAX_RETURN_SIDE / side, 1) * 0.95;
    returned = await render(scale * factor);
    lines.push(
      `The image is too large to return inline (${Math.round(result.width * scale)}x${Math.round(result.height * scale)} px, ${(result.png.length / 1e6).toFixed(1)} MB), so this is a preview at scale ${(scale * factor).toFixed(2)}.` +
        " The full image is in the saved file.",
    );
  }
  lines.push(...issues);
  if (result.warnings.length) lines.push(`Render warnings:\n${result.warnings.map((w) => `  - ${w}`).join("\n")}`);
  lines.push(RENDER_NEXT_STEP);
  const content: Content[] = [{ type: "image", data: returned.png.toString("base64"), mimeType: "image/png" }, { type: "text", text: lines.join("\n") }];
  if (args.include_html) content.push({ type: "text", text: result.html.replace(/url\(data:font\/woff2;base64,[^)]+\)/g, "url(<font>)") });
  return { content };
}

function panelSummary(panels: MatrixPanel[]): string {
  return `${plural(panels.length, "panel")}: ${panels.map((p) => `${p.label} ${p.width}px`).join(", ")}`;
}

function errorResult(err: unknown) {
  return { isError: true, content: [{ type: "text" as const, text: `Error: ${(err as Error).message ?? String(err)}` }] };
}

// ------------------------------------------------------------------- server

/**
 * Sent to the client when it connects. Clients that support MCP server instructions (Claude Code, Claude Desktop and
 * others) add this to the agent's context, so the agent uses the tools without the user having to ask.
 */
const INSTRUCTIONS = `discord-visualiser renders Discord messages, embeds, components (including Components V2) and modals to PNGs that match the real Discord client, so you can see a design before anyone ships it.

WHEN TO USE IT
Use it, without being asked, whenever you create or change anything a Discord user will see: message content, embeds, buttons, select menus, Components V2 layouts (containers, sections, galleries, separators, files), slash command and ephemeral replies, and modals. This applies in any language or library (discord.js, discord.py, Pycord, JDA, Discord.Net, serenity, raw API calls): work out the API payload the code produces and render that. Don't ship user-facing Discord UI you haven't looked at.

HOW TO USE IT
1. Render the draft with render_messages (or render_modal for a modal). Use realistic content: real labels, typical values for dynamic text, and the worst case where it matters (longest names, most items, empty states). If the code builds several states (loading, success, error, paginated pages), render each one.
2. Look at the image critically, as the person who will use it, and fix what you see:
   - Hierarchy: the most important information is first and stands out; it is easy to scan.
   - Nothing is truncated, cramped, wrapped awkwardly or wider than it needs to be.
   - Actions are clear: short, specific button labels; one primary action at most; related controls grouped; destructive actions use the danger style.
   - Consistent spacing, accent colours and emoji use; no walls of text; separators and sections used to group, not decorate.
   - Readable in dark and light themes and on narrow screens: check theme "base" (or ["dark", "light"]) with width [420, 800] in one grid.
   - Fix every error and warning the tool reports. Errors mean Discord would reject the payload.
3. Change the code, render again, and repeat until the design is user friendly and visually appealing, not just valid. Two to four rounds is normal. Mention notable design changes you made to the user.
4. When the work is done, show the user the final preview of every message or modal you built or changed. The user cannot see your tool results, so a preview you only looked at doesn't count. Every render is saved as a PNG and its path is in the result (pass output_path to choose where, such as a previews folder in the project). In your final reply, include each final image, or its file path if you can't show images, with one line on what it shows.

TIPS
- validate checks Discord's limits without rendering; it is a quick check, not a substitute for looking.
- Mentions render as names when you pass context.users, context.roles or context.channels.
- Image url fields accept local file paths, so you can preview with the project's own assets.
- Set author (name, avatar_url) to the bot's real name and avatar so the preview looks like the real thing.`;

/** Appended to every render result so the loop continues even in clients that don't show the server instructions. */
const RENDER_NEXT_STEP =
  "Next: check this image for hierarchy, truncation, cramped or awkward wrapping, unclear actions and theme or width problems, fix what you find, and render again. " +
  "When the work is done, show the user the final preview (the saved PNG above) in your reply.";

const server = new McpServer({ name: "discord-visualiser", version: VERSION }, { instructions: INSTRUCTIONS });

server.registerTool(
  "render_messages",
  {
    title: "Render Discord messages",
    description:
      "Shows what one or more Discord messages will look like, as a PNG that matches the Discord client. Use it whenever you build or change " +
      "a message, embed or component layout a Discord user will see, even if the user didn't ask: render, look, improve, and render again until " +
      "the design is user friendly and visually appealing, then show the user the final PNG (its saved path is in the result). " +
      "Pass the exact API payload: content with Discord markdown, embeds, buttons and selects, Components V2 (containers, sections, " +
      "text displays, media galleries, separators, files), attachments, and ephemeral or slash command replies. Several messages render as a " +
      "channel, grouping consecutive messages by the same author. Pass several themes or widths to compare them side by side in one grid. " +
      "Also reports anything Discord would reject. For modals, use render_modal.",
    inputSchema: {
      messages: messagesSchema,
      theme: themesParam,
      width: widthParam,
      ...renderOptionsShape,
      transparent: renderOptionsShape.transparent.describe("Single image only: transparent background instead of the chat background."),
      ...gridShape,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (args) => {
    try {
      const messages = args.messages as RenderMessageInput[];
      const themes = themeList(args.theme);
      const widths = widthList(args.width);
      const grid = themes.length > 1 || widths.length > 1;
      const { scale: _s, output_path: _o, include_html: _h, columns, labels, ...opts } = args;
      const issues = messages.flatMap((m, i) => issueLines(messages.length > 1 ? `messages[${i}]` : "the message", validateMessage(m.message)));
      const what = plural(messages.length, "message");
      if (!grid) {
        return await renderAndRespond(
          (scale) => renderMessages(messages, { ...(opts as RenderOptions), theme: themes[0], width: widths[0], scale }),
          args,
          (r) => `Rendered ${what}: ${r.width}x${r.height} CSS px.`,
          issues,
          "message",
        );
      }
      let panels: MatrixPanel[] = [];
      const { theme: _t, width: _w, transparent, ...rest } = opts as RenderOptions;
      if (transparent) issues.push("transparent is ignored in a grid.");
      return await renderAndRespond(
        async (scale) => {
          const r = await renderMatrix(messages, { ...rest, themes, widths, columns, labels, scale });
          panels = r.panels;
          return r;
        },
        args,
        (r) => `Rendered ${what} in ${panelSummary(panels)} (${r.width}x${r.height} CSS px).`,
        issues,
        "message-grid",
      );
    } catch (err) {
      return errorResult(err);
    }
  },
);

server.registerTool(
  "render_modal",
  {
    title: "Render a Discord modal",
    description:
      "Shows what a modal (the popup form a MODAL interaction response opens) will look like, as a PNG that matches the Discord client. " +
      "Use it whenever you build or change a modal, even if the user didn't ask: render, look, improve, and render again until the form is clear " +
      "and easy to fill in, then show the user the final PNG (its saved path is in the result). It draws the " +
      "title, app icon, Discord's submission warning, text displays, labels with text inputs, selects, file uploads, radio groups, checkbox " +
      "groups and checkboxes, and the Cancel/Submit buttons. Pass the exact data of the type 9 response. Show validation errors with errors. " +
      "Pass several themes to compare them side by side. Also reports anything Discord would reject.",
    inputSchema: {
      modal: modalSchema,
      application: z
        .object({
          name: z.string().optional().describe("App name, shown in the submission warning. Default 'Bot'."),
          icon_url: z.string().optional().describe("App icon URL or local file. Default: a Discord default avatar."),
          id: z.string().optional().describe("App ID (picks the default avatar)."),
        })
        .optional()
        .describe("The app that opens the modal."),
      errors: z
        .record(z.string(), z.string())
        .optional()
        .describe("Fields to show in Discord's error state, by custom_id, with the message. An empty string shows Discord's 'This field is required.'"),
      backdrop: z.boolean().optional().describe("Show the modal over Discord's dimmed backdrop (default true), or alone on a transparent background."),
      upload_limit: z.string().optional().describe("Upload size limit in the file upload hint, e.g. '10 MB'. Default '20 MB'."),
      theme: themesParam,
      scale: renderOptionsShape.scale,
      context: renderOptionsShape.context,
      output_path: renderOptionsShape.output_path,
      include_html: renderOptionsShape.include_html,
      ...gridShape,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (args) => {
    try {
      const modal = args.modal as ModalPayload;
      const themes = themeList(args.theme);
      const opts = { backdrop: args.backdrop, application: args.application, errors: args.errors, upload_limit: args.upload_limit, context: args.context };
      const issues = issueLines("the modal", validateModal(modal));
      const what = `modal "${modal.title ?? ""}"`;
      if (themes.length === 1) {
        return await renderAndRespond(
          (scale) => renderModal(modal, { ...opts, theme: themes[0], scale }),
          args,
          (r) => `Rendered ${what}: ${r.width}x${r.height} CSS px.`,
          issues,
          modal.custom_id || "modal",
        );
      }
      let panels: MatrixPanel[] = [];
      return await renderAndRespond(
        async (scale) => {
          const r = await renderModalMatrix(modal, { ...opts, themes, columns: args.columns, labels: args.labels, scale });
          panels = r.panels;
          return r;
        },
        args,
        (r) => `Rendered ${what} in ${panelSummary(panels)} (${r.width}x${r.height} CSS px).`,
        issues,
        `${modal.custom_id || "modal"}-grid`,
      );
    } catch (err) {
      return errorResult(err);
    }
  },
);

server.registerTool(
  "validate",
  {
    title: "Validate a Discord message or modal",
    description:
      "Checks a message payload or a modal against Discord's API limits and component rules, without rendering it. Faster than rendering; " +
      "use it in loops or for quick checks. It can't tell you whether a design looks good, so still render user-facing work before you finish. " +
      "Pass exactly one of message or modal.",
    inputSchema: {
      message: messageSchema.optional(),
      modal: modalSchema.optional(),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ message, modal }) => {
    if ((message === undefined) === (modal === undefined)) return errorResult(new Error("Pass exactly one of message or modal."));
    const result = message ? validateMessage(message as MessagePayload) : validateModal(modal as ModalPayload);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

server.registerTool(
  "list_themes",
  {
    title: "List themes and theme tokens",
    description:
      "Lists the Discord themes (Dark, Ash, Onyx, Light and the Nitro colour themes) and the colour tokens a custom theme can override. " +
      "Pass theme for one theme's token values, or include_tokens for every theme's.",
    inputSchema: {
      theme: z.enum(THEME_NAMES).optional().describe("Return only this theme, with its token values."),
      include_tokens: z.boolean().optional().describe("Include every theme's token values (long). Default false."),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ theme, include_tokens }) => {
    if (theme) {
      return { content: [{ type: "text", text: JSON.stringify({ name: theme, ...themeInfo(theme), tokens: themeTokens(theme) }, null, 2) }] };
    }
    const fonts = await loadFontCss();
    const out = {
      themes: THEME_NAMES.map((t) => ({ name: t, ...themeInfo(t), ...(include_tokens ? { tokens: themeTokens(t) } : {}) })),
      tokens: TOKEN_DESCRIPTIONS,
      custom_theme_example: { base: "dark", tokens: { "bg-chat": "#101014", "embed-bg": "#1c1c22" } },
      fonts: fonts.warning ? { status: "missing", detail: fonts.warning } : { status: "ok", directory: fontDir() },
    };
    return { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
  },
);

server.registerTool(
  "compare_images",
  {
    title: "Compare two PNG images",
    description:
      "Compares two PNG files pixel by pixel, e.g. a render against a screenshot of the real Discord client or a previous render. " +
      "Returns the share of differing pixels and a diff image (differences in red).",
    inputSchema: {
      actual_path: z.string().describe("Path to the first PNG."),
      expected_path: z.string().describe("Path to the reference PNG."),
      threshold: z.number().min(0).max(1).optional().describe("Per-pixel colour tolerance, 0-1. Default 0.1."),
      diff_path: z.string().optional().describe("Also save the diff image here."),
    },
    annotations: { readOnlyHint: false, openWorldHint: false },
  },
  async ({ actual_path, expected_path, threshold, diff_path }) => {
    try {
      const r = comparePngs(await readFile(resolve(actual_path)), await readFile(resolve(expected_path)), threshold);
      if (diff_path) {
        await mkdir(dirname(resolve(diff_path)), { recursive: true });
        await writeFile(resolve(diff_path), r.diffPng);
      }
      const text = [
        `Differing pixels: ${r.mismatchedPixels} of ${r.width * r.height} (${r.mismatchPercent.toFixed(3)}%).`,
        r.sizeMatches
          ? `Both images are ${r.width}x${r.height}.`
          : `Sizes differ: actual ${r.actualSize.width}x${r.actualSize.height}, expected ${r.expectedSize.width}x${r.expectedSize.height}; compared the overlapping ${r.width}x${r.height}.`,
        diff_path ? `Diff saved to ${resolve(diff_path)}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      return { content: [{ type: "image", data: r.diffPng.toString("base64"), mimeType: "image/png" }, { type: "text", text }] };
    } catch (err) {
      return errorResult(err);
    }
  },
);

server.registerPrompt(
  "design_discord_ui",
  {
    title: "Design Discord UI with live previews",
    description: "Build or improve a Discord message, embed, component layout or modal, previewing and refining it until it looks right.",
    argsSchema: {
      request: z.string().describe("What to build or improve, e.g. 'a /profile command reply with stats and buttons'."),
    },
  },
  ({ request }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text:
            `${request}\n\n` +
            "Preview every user-facing message and modal with the discord-visualiser tools as you work. Render realistic content, check it in dark " +
            "and light themes at narrow and wide widths, and keep refining until it is user friendly and visually appealing. When you're done, " +
            "show me the final preview(s) and say briefly what you changed along the way.",
        },
      },
    ],
  }),
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  const shutdown = async () => {
    await closeBrowser().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  process.stdin.on("close", shutdown);
  console.error(`discord-visualiser MCP server ${VERSION} running on stdio`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
