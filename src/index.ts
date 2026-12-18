#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { renderMatrix, renderMessages, renderModal, type RenderOptions, type RenderResult } from "./render/index.js";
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
    flags: z.number().int().optional().describe("Message flags. 32768 (1<<15) = IS_COMPONENTS_V2; 4 = SUPPRESS_EMBEDS."),
  })
  .describe("The message payload exactly as sent to the Discord API (create message / interaction response data).");

const authorSchema = z
  .object({
    name: z.string().describe("Display name."),
    avatar_url: z.string().optional().describe("Avatar image URL. Defaults to a Discord default avatar."),
    id: z.string().optional().describe("User ID (picks the default avatar)."),
    bot: z.boolean().optional().describe("Show the APP tag. Default true when author is omitted."),
    color: z.union([z.string(), z.number()]).optional().describe("Name colour, e.g. a role colour."),
  })
  .describe("Who sent the message. Default: an app called 'Bot'.");

const mentionedSchema = z
  .boolean()
  .optional()
  .describe("The viewer is mentioned (directly, by @everyone/@here, or through a role they have): Discord highlights the message.");
const interactionSchema = z
  .object({
    name: z.string().describe("Command name without the slash, e.g. ping or config set."),
    user: authorSchema.optional().describe("Who used the command; color is their role colour."),
  })
  .optional()
  .describe("The slash command this message answers: shows the 'user used /command' line above it, as on interaction responses.");

const messagesSchema = z
  .array(
    z.object({
      message: messageSchema,
      author: authorSchema.optional(),
      timestamp: z.string().optional(),
      edited: z.boolean().optional(),
      mentioned: mentionedSchema,
      interaction: interactionSchema,
      grouped: z.boolean().optional().describe("Force grouping with the previous message (true) or a new header (false)."),
    }),
  )
  .min(1)
  .max(50);

const themeSchema = z
  .union([
    z.enum(THEME_NAMES),
    z.object({
      base: z.enum(THEME_NAMES).optional().describe("Theme to start from. Default dark."),
      tokens: z.record(z.string(), z.string()).optional().describe("Token overrides, e.g. {\"bg-chat\": \"#101014\"}. See list_themes for token names."),
    }),
  ])
  .describe(
    "A theme name: dark, ash, onyx, light, or one of Discord's Nitro colour themes (e.g. mint-apple, sunset, chroma-glow, vice-city; list_themes has them all). Or a custom theme: a base plus token overrides.",
  );

const renderOptionsShape = {
  theme: themeSchema.optional(),
  width: z.number().int().min(200).max(4000).optional().describe("Width of the chat area in CSS pixels. Default 800."),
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
  output_path: z.string().optional().describe("Also save the PNG to this file path."),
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

function issueLines(label: string, v: ValidationResult): string[] {
  const fmt = (list: { path: string; message: string }[]) => list.map((e) => `  - ${e.path ? e.path + ": " : ""}${e.message}`).join("\n");
  const lines: string[] = [];
  if (v.errors.length) lines.push(`Discord would reject ${label}:\n${fmt(v.errors)}`);
  if (v.warnings.length) lines.push(`Warnings for ${label}:\n${fmt(v.warnings)}`);
  return lines;
}

function toRenderOptions(args: Record<string, unknown>): RenderOptions {
  const { theme, width, scale, padding, transparent, locale, time_zone, now, reveal_spoilers, context } = args as RenderOptions;
  return { theme, width, scale, padding, transparent, locale, time_zone, now, reveal_spoilers, context };
}

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

async function renderResponse(
  messages: RenderMessageInput[],
  args: Record<string, unknown>,
  rendered?: { result: RenderResult; summary: string },
): Promise<{ content: Content[] }> {
  const result = rendered?.result ?? (await renderMessages(messages, toRenderOptions(args)));
  const lines: string[] = [
    rendered?.summary ?? `Rendered ${messages.length} message${messages.length === 1 ? "" : "s"}: ${result.width}x${result.height} CSS px.`,
  ];
  if (typeof args.output_path === "string") {
    const path = resolve(args.output_path);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, result.png);
    lines.push(`Saved PNG to ${path}`);
  }
  messages.forEach((m, i) => {
    const v = validateMessage(m.message);
    const label = messages.length > 1 ? `messages[${i}]` : "message";
    if (v.errors.length) lines.push(`Discord would reject ${label}:\n${v.errors.map((e) => `  - ${e.path ? e.path + ": " : ""}${e.message}`).join("\n")}`);
    if (v.warnings.length) lines.push(`Warnings for ${label}:\n${v.warnings.map((e) => `  - ${e.path ? e.path + ": " : ""}${e.message}`).join("\n")}`);
  });
  if (result.warnings.length) lines.push(`Render warnings:\n${result.warnings.map((w) => `  - ${w}`).join("\n")}`);
  const content: Content[] = [{ type: "image", data: result.png.toString("base64"), mimeType: "image/png" }, { type: "text", text: lines.join("\n") }];
  if (args.include_html) content.push({ type: "text", text: result.html.replace(/url\(data:font\/woff2;base64,[^)]+\)/g, "url(<font>)") });
  return { content };
}

function errorResult(err: unknown) {
  return { isError: true, content: [{ type: "text" as const, text: `Error: ${(err as Error).message ?? String(err)}` }] };
}

// ------------------------------------------------------------------- server

const server = new McpServer({ name: "discord-visualiser", version: VERSION });

server.registerTool(
  "render_message",
  {
    title: "Render a Discord message",
    description:
      "Renders a Discord message to a PNG that looks like the Discord client: content with Discord markdown, embeds, " +
      "legacy components (buttons, selects) and Components V2 (containers, sections, text displays, media galleries, separators, files). " +
      "Ephemeral messages (flags 64) get Discord's 'Only you can see this' styling. " +
      "Pass the exact payload you would send to the Discord API. Also reports anything Discord would reject.",
    inputSchema: {
      message: messageSchema,
      author: authorSchema.optional(),
      timestamp: z.string().optional().describe("ISO time the message was sent. Default: now."),
      edited: z.boolean().optional().describe("Show the (edited) marker."),
      mentioned: mentionedSchema,
      interaction: interactionSchema,
      ...renderOptionsShape,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (args) => {
    try {
      const a = args as Record<string, unknown>;
      return await renderResponse(
        [
          {
            message: args.message as MessagePayload,
            author: args.author,
            timestamp: args.timestamp,
            edited: args.edited,
            mentioned: args.mentioned,
            interaction: args.interaction,
          },
        ],
        a,
      );
    } catch (err) {
      return errorResult(err);
    }
  },
);

server.registerTool(
  "render_conversation",
  {
    title: "Render several Discord messages",
    description:
      "Renders a sequence of messages as they appear in a Discord channel. Consecutive messages by the same author are grouped " +
      "under one header, as Discord does (override with grouped).",
    inputSchema: {
      messages: messagesSchema,
      ...renderOptionsShape,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (args) => {
    try {
      return await renderResponse(args.messages as RenderMessageInput[], args as Record<string, unknown>);
    } catch (err) {
      return errorResult(err);
    }
  },
);

const THEME_SETS: Record<string, string[]> = {
  base: [...BUILTIN_THEMES],
  colour: Object.keys(PRESETS),
  all: THEME_NAMES,
};

server.registerTool(
  "render_matrix",
  {
    title: "Render messages across themes and widths",
    description:
      "Renders the same message(s) once per theme (and per width), side by side in one labelled grid image, to check how a design " +
      "looks across Discord's themes, the Nitro colour themes, custom themes and window sizes. Takes the same messages as render_conversation.",
    inputSchema: {
      messages: messagesSchema,
      themes: z
        .union([z.array(themeSchema).min(1).max(40), z.enum(["base", "colour", "all"])])
        .optional()
        .describe(
          "Themes to compare, one panel each: theme names or custom themes. Or a set: base (dark, ash, onyx, light; the default), colour (the 23 Nitro colour themes) or all.",
        ),
      widths: z
        .array(z.number().int().min(200).max(4000))
        .min(1)
        .max(6)
        .optional()
        .describe("Chat widths in CSS pixels, one row of panels each. Default [800]."),
      columns: z.number().int().min(1).max(12).optional().describe("Panels per row. Default: the number of themes, at most 4."),
      labels: z.boolean().optional().describe("Label each panel with its theme (and width). Default true."),
      scale: renderOptionsShape.scale,
      padding: renderOptionsShape.padding,
      locale: renderOptionsShape.locale,
      time_zone: renderOptionsShape.time_zone,
      now: renderOptionsShape.now,
      reveal_spoilers: renderOptionsShape.reveal_spoilers,
      context: renderOptionsShape.context,
      output_path: renderOptionsShape.output_path,
      include_html: renderOptionsShape.include_html,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (args) => {
    try {
      const themes = (typeof args.themes === "string" ? THEME_SETS[args.themes] : args.themes) as ThemeInput[] | undefined;
      const { theme: _t, width: _w, transparent: _x, ...rest } = toRenderOptions(args as Record<string, unknown>);
      const result = await renderMatrix(args.messages as RenderMessageInput[], {
        ...rest,
        themes,
        widths: args.widths,
        columns: args.columns,
        labels: args.labels,
      });
      const n = args.messages.length;
      const summary =
        `Rendered ${n} message${n === 1 ? "" : "s"} in ${result.panels.length} panels (${result.width}x${result.height} CSS px): ` +
        result.panels.map((p) => `${p.label} ${p.width}px`).join(", ") +
        ".";
      return await renderResponse(args.messages as RenderMessageInput[], args as Record<string, unknown>, { result, summary });
    } catch (err) {
      return errorResult(err);
    }
  },
);

server.registerTool(
  "validate_message",
  {
    title: "Validate a Discord message payload",
    description: "Checks a message payload against Discord's API limits and component rules, without rendering it.",
    inputSchema: { message: messageSchema },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ message }) => {
    const result = validateMessage(message as MessagePayload);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

server.registerTool(
  "render_modal",
  {
    title: "Render a Discord modal",
    description:
      "Renders a modal (the popup form a MODAL interaction response opens) to a PNG that looks like the Discord client: title, app icon, " +
      "Discord's submission warning, text displays, labels with text inputs, selects, file uploads, radio groups, checkbox groups and " +
      "checkboxes, and the Cancel/Submit buttons. Pass the exact data of the type 9 response. Show validation errors with errors. " +
      "Also reports anything Discord would reject.",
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
      theme: themeSchema.optional(),
      scale: renderOptionsShape.scale,
      context: renderOptionsShape.context,
      output_path: renderOptionsShape.output_path,
      include_html: renderOptionsShape.include_html,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (args) => {
    try {
      const modal = args.modal as ModalPayload;
      const result = await renderModal(modal, {
        theme: args.theme as ThemeInput | undefined,
        scale: args.scale,
        backdrop: args.backdrop,
        application: args.application,
        errors: args.errors,
        upload_limit: args.upload_limit,
        context: args.context,
      });
      const lines = [`Rendered modal "${modal.title ?? ""}": ${result.width}x${result.height} CSS px.`];
      if (typeof args.output_path === "string") {
        const path = resolve(args.output_path);
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, result.png);
        lines.push(`Saved PNG to ${path}`);
      }
      lines.push(...issueLines("the modal", validateModal(modal)));
      if (result.warnings.length) lines.push(`Render warnings:\n${result.warnings.map((w) => `  - ${w}`).join("\n")}`);
      const content: Content[] = [{ type: "image", data: result.png.toString("base64"), mimeType: "image/png" }, { type: "text", text: lines.join("\n") }];
      if (args.include_html) content.push({ type: "text", text: result.html.replace(/url\(data:font\/woff2;base64,[^)]+\)/g, "url(<font>)") });
      return { content };
    } catch (err) {
      return errorResult(err);
    }
  },
);

server.registerTool(
  "validate_modal",
  {
    title: "Validate a Discord modal",
    description: "Checks a modal (MODAL interaction response data) against Discord's limits and component rules, without rendering it.",
    inputSchema: { modal: modalSchema },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ modal }) => {
    const result = validateModal(modal as ModalPayload);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

server.registerTool(
  "list_themes",
  {
    title: "List themes and theme tokens",
    description:
      "Lists the Discord themes (Dark, Ash, Onyx, Light and the Nitro colour themes) and the colour tokens a custom theme can override. Pass include_tokens for each theme's values.",
    inputSchema: {
      include_tokens: z.boolean().optional().describe("Include every theme's token values. Default false."),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ include_tokens }) => {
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
