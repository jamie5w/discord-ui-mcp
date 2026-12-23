#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
	MAX_PANELS,
	renderMatrix,
	renderMessages,
	renderModal,
	renderModalMatrix,
	type MatrixPanel,
	type RenderOptions,
	type RenderResult,
} from "./render/index.js";
import { closeBrowser } from "./render/browser.js";
import { VERSION } from "./version.js";
import {
	validateMessage,
	validateModal,
	type ValidationResult,
} from "./validate.js";
import {
	BUILTIN_THEMES,
	THEME_NAMES,
	TOKEN_DESCRIPTIONS,
	type ThemeInput,
} from "./themes.js";
import { PRESETS } from "./theme-presets.js";
import type { ModalPayload, RenderMessageInput } from "./types.js";
import { findNumericIds, numericIdMessage } from "./ids.js";

// ------------------------------------------------------------------- schemas

function rejectNumericIds(value: unknown, ctx: z.RefinementCtx) {
	for (const { path, value: id } of findNumericIds(value))
		ctx.addIssue({ code: "custom", path, message: numericIdMessage(id) });
}

const componentSchema = z
	.looseObject({
		type: z
			.number()
			.int()
			.describe(
				"Component type: 1 action row, 2 button, 3-8 selects, 4 text input, 9 section, 10 text display, 11 thumbnail (size 0-4), 12 media gallery, 13 file, 14 separator, 17 container, " +
					"18 label, 19 file upload, 21 radio group, 22 checkbox group, 23 checkbox, 24 collapsible, 25 overflow menu, 26 menu action item, 28 color picker. " +
					"Thumbnail size: 0 large responsive (default), 1 large, 2 medium responsive, 3 medium, 4 small. " +
					"Collapsible: items (1-10), each with label, optional description, expanded (default false) and components; top level or in a container. " +
					"Overflow menu: groups (1-8), each with an optional label and components (menu action items, at most 8 in the whole menu); in an action row or as a section accessory. " +
					"Add open: true to preview it opened, and remove it before sending, as it isn't part of Discord's API. " +
					"Menu action item: label, style (1 default, 2 danger, 3 link), custom_id (or url for links), optional description, emoji and disabled. " +
					"Color picker (modals, in a label): custom_id, optional required (default true) and default (an RGB integer).",
			),
	})
	.describe(
		"A Discord component object, exactly as sent to the Discord API (nested components allowed). Give IDs (emoji, user, role, channel, SKU) as strings, not numbers.",
	);

const embedSchema = z
	.looseObject({
		title: z.string().optional(),
		description: z.string().optional(),
		url: z.string().optional(),
		color: z.number().int().nullable().optional(),
		timestamp: z.string().optional(),
		author: z
			.looseObject({
				name: z.string(),
				url: z.string().optional(),
				icon_url: z.string().optional(),
			})
			.optional(),
		footer: z
			.looseObject({ text: z.string(), icon_url: z.string().optional() })
			.optional(),
		fields: z
			.array(
				z.looseObject({
					name: z.string(),
					value: z.string(),
					inline: z.boolean().optional(),
				}),
			)
			.optional(),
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
			.array(
				z.looseObject({
					filename: z.string(),
					url: z.string().optional(),
					size: z.number().optional(),
					content_type: z.string().optional(),
					description: z.string().optional(),
					is_spoiler: z
						.boolean()
						.optional()
						.describe("Marks the attachment as a spoiler, as when uploading."),
					flags: z
						.number()
						.int()
						.optional()
						.describe("Attachment flags; 8 (1<<3) = IS_SPOILER."),
				}),
			)
			.optional()
			.describe(
				"Attachments. Images are shown as a gallery, other files as file cards. url is the image to display: a URL, data URL or local file path. A filename starting with SPOILER_, is_spoiler or the IS_SPOILER flag makes it a spoiler.",
			),
		flags: z
			.number()
			.int()
			.optional()
			.describe(
				"Message flags, combined with |. 32768 (1<<15) = IS_COMPONENTS_V2; 64 (1<<6) = EPHEMERAL; 4 = SUPPRESS_EMBEDS.",
			),
		reactions: z
			.array(
				z.looseObject({
					emoji: z.looseObject({
						name: z.string().optional(),
						id: z.string().optional(),
					}),
					count: z.number().int(),
					me: z.boolean().optional(),
				}),
			)
			.optional()
			.describe(
				'Display only (not part of a send payload): reactions under the message, e.g. [{"emoji": {"name": "👍"}, "count": 3, "me": true}].',
			),
	})
	.describe(
		"The message payload exactly as sent to the Discord API (create message / interaction response data). Give IDs as strings, not numbers.",
	)
	.superRefine(rejectNumericIds);

const authorSchema = z
	.object({
		name: z.string().describe("Display name."),
		avatar_url: z
			.string()
			.optional()
			.describe("Avatar image URL. Defaults to a Discord default avatar."),
		id: z.string().optional().describe("User ID (picks the default avatar)."),
		bot: z
			.boolean()
			.optional()
			.describe(
				"Show the APP tag next to the name. Default true, even when you set name; set false for a regular user.",
			),
		color: z
			.union([z.string(), z.number()])
			.optional()
			.describe("Name colour, e.g. a role colour."),
	})
	.describe(
		"Who sent the message. Default: an app called 'Bot'. Any author is shown as an app (APP tag) unless bot is false.",
	);

const userSchema = z.object({
	name: z.string().describe("Display name."),
	avatar_url: z.string().optional(),
	id: z.string().optional(),
	color: z
		.union([z.string(), z.number()])
		.optional()
		.describe("Their role colour."),
});

const mentionedSchema = z
	.boolean()
	.optional()
	.describe(
		"The viewer is mentioned (directly, by @everyone/@here, or through a role they have): Discord highlights the message.",
	);
const interactionSchema = z
	.object({
		name: z
			.string()
			.describe("Command name without the slash, e.g. ping or config set."),
		user: userSchema.optional().describe("Who used the command."),
	})
	.optional()
	.describe(
		"The slash command this message answers: shows the 'user used /command' line above it, as on interaction responses.",
	);

const messagesSchema = z
	.array(
		z.object({
			message: messageSchema,
			author: authorSchema.optional(),
			mentioned: mentionedSchema,
			interaction: interactionSchema,
			timestamp: z
				.string()
				.optional()
				.describe("ISO time the message was sent. Default: now."),
			edited: z.boolean().optional().describe("Show the (edited) marker."),
			grouped: z
				.boolean()
				.optional()
				.describe(
					"Force grouping with the previous message (true) or a new header (false).",
				),
		}),
	)
	.min(1)
	.max(50);

// Theme names are plain strings (checked when rendering) so the long list of names appears once, in the description.
const themeSchema = z.union([
	z.string(),
	z.object({
		base: z.string().optional().describe("Theme to start from. Default dark."),
		tokens: z
			.record(z.string(), z.string())
			.optional()
			.describe(
				`Colour overrides by token, e.g. {"bg-chat": "#101014"}. Tokens: ${Object.keys(TOKEN_DESCRIPTIONS).join(", ")}.`,
			),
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
	.union([
		z.number().int().min(200).max(4000),
		z.array(z.number().int().min(200).max(4000)).min(1).max(6),
	])
	.optional()
	.describe(
		"Width of the chat area in CSS pixels, or a list of widths to compare (one grid row each). Default 800.",
	);

const gridShape = {
	columns: z
		.number()
		.int()
		.min(1)
		.max(12)
		.optional()
		.describe(
			"Grid only: panels per row. Default: the number of themes, at most 4.",
		),
	labels: z
		.boolean()
		.optional()
		.describe(
			"Grid only: label each panel with its theme (and width). Default true.",
		),
};

const renderOptionsShape = {
	scale: z
		.number()
		.min(0.5)
		.max(4)
		.optional()
		.describe("Pixel ratio of the PNG (2 for retina). Default 1."),
	padding: z
		.number()
		.int()
		.min(0)
		.max(200)
		.optional()
		.describe("Space above and below the messages. Default 16."),
	transparent: z
		.boolean()
		.optional()
		.describe("Transparent background instead of the chat background."),
	locale: z
		.string()
		.optional()
		.describe("Locale for timestamps, e.g. en-US (default) or en-GB."),
	time_zone: z
		.string()
		.optional()
		.describe("IANA time zone for timestamps. Default UTC."),
	now: z
		.string()
		.optional()
		.describe(
			"ISO time to treat as now, for relative and Today timestamps. Default: the current time.",
		),
	reveal_spoilers: z
		.boolean()
		.optional()
		.describe(
			"Show every spoiler revealed: ||text||, spoilered attachments, and Components V2 thumbnails, gallery items, files and containers with spoiler: true.",
		),
	context: z
		.object({
			users: z
				.record(
					z.string(),
					z.object({
						name: z.string(),
						color: z.union([z.string(), z.number()]).optional(),
						avatar_url: z
							.string()
							.optional()
							.describe("Shown in select menu default values"),
					}),
				)
				.optional(),
			roles: z
				.record(
					z.string(),
					z.object({
						name: z.string(),
						color: z.union([z.string(), z.number()]).optional(),
					}),
				)
				.optional(),
			channels: z.record(z.string(), z.object({ name: z.string() })).optional(),
			emojis: z
				.record(z.string(), z.string())
				.optional()
				.describe("Custom emoji image URL overrides by emoji ID."),
			attachments: z
				.record(z.string(), z.string())
				.optional()
				.describe(
					"Maps filename (as in attachment://filename) to a URL, data URL or local file path to display.",
				),
		})
		.optional()
		.describe(
			"Names for <@user>, <@&role> and <#channel> mentions, and attachment:// lookups. Keys are IDs (or filenames).",
		),
	output_path: z
		.string()
		.optional()
		.describe(
			"Where to save the PNG, e.g. a previews folder in the project for the final version you show the user. Default: a new file in the system temp folder; the result gives the path.",
		),
	include_html: z
		.boolean()
		.optional()
		.describe("Also return the HTML used to render (fonts omitted)."),
};

const modalSchema = z
	.looseObject({
		custom_id: z.string().describe("The modal's custom_id (1-100 characters)."),
		title: z.string().describe("Title shown at the top (max 45 characters)."),
		components: z
			.array(componentSchema)
			.describe(
				"1-5 components: Text Display (10), or Label (18) with label, optional description and one component: text input (4), " +
					"select (3, 5-8), file upload (19), radio group (21), checkbox group (22), checkbox (23) or color picker (28). A text input in an action row (1) still works but is deprecated.",
			),
	})
	.describe(
		"The modal exactly as in the data of a MODAL (type 9) interaction response. Give IDs as strings, not numbers.",
	)
	.superRefine(rejectNumericIds);

// ------------------------------------------------------------------ helpers

type Content =
	| { type: "text"; text: string }
	| { type: "image"; data: string; mimeType: string };

function issueLines(label: string, v: ValidationResult): string[] {
	const fmt = (list: { path: string; message: string }[]) =>
		list
			.map((e) => `  - ${e.path ? e.path + ": " : ""}${e.message}`)
			.join("\n");
	const lines: string[] = [];
	if (v.errors.length)
		lines.push(`Discord would reject ${label}:\n${fmt(v.errors)}`);
	if (v.warnings.length)
		lines.push(`Warnings for ${label}:\n${fmt(v.warnings)}`);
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
export const PREVIEW_DIR =
	process.env.DISCORD_UI_PREVIEW_DIR ??
	process.env.DISCORD_VISUALISER_PREVIEW_DIR ??
	join(tmpdir(), "discord-ui-mcp", "previews");

let previewCount = 0;

/** A new file name in PREVIEW_DIR, e.g. 20261218-145012-3-welcome.png. */
function previewPath(slug: string): string {
	const stamp = new Date()
		.toISOString()
		.replace(/[-:]/g, "")
		.replace("T", "-")
		.slice(0, 15);
	const name =
		slug
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "")
			.slice(0, 40) || "render";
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
	const path =
		typeof args.output_path === "string" ?
			resolve(args.output_path)
		:	previewPath(slug);
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, result.png);
	lines.push(`Saved PNG to ${path}`);
	let returned = result;
	const side = Math.max(result.width, result.height) * scale;
	if (result.png.length > MAX_RETURN_BYTES || side > MAX_RETURN_SIDE) {
		const factor =
			Math.min(
				Math.sqrt(MAX_RETURN_BYTES / result.png.length),
				MAX_RETURN_SIDE / side,
				1,
			) * 0.95;
		returned = await render(scale * factor);
		lines.push(
			`The image is too large to return inline (${Math.round(result.width * scale)}x${Math.round(result.height * scale)} px, ${(result.png.length / 1e6).toFixed(1)} MB), so this is a preview at scale ${(scale * factor).toFixed(2)}.` +
				" The full image is in the saved file.",
		);
	}
	lines.push(...issues);
	if (result.warnings.length)
		lines.push(
			`Render warnings:\n${result.warnings.map((w) => `  - ${w}`).join("\n")}`,
		);
	lines.push(RENDER_NEXT_STEP);
	const content: Content[] = [
		{
			type: "image",
			data: returned.png.toString("base64"),
			mimeType: "image/png",
		},
		{ type: "text", text: lines.join("\n") },
	];
	if (args.include_html)
		content.push({
			type: "text",
			text: result.html.replace(
				/url\(data:font\/woff2;base64,[^)]+\)/g,
				"url(<font>)",
			),
		});
	return { content };
}

function panelSummary(panels: MatrixPanel[]): string {
	return `${plural(panels.length, "panel")}: ${panels.map((p) => `${p.label} ${p.width}px`).join(", ")}`;
}

function errorResult(err: unknown) {
	return {
		isError: true,
		content: [
			{
				type: "text" as const,
				text: `Error: ${(err as Error).message ?? String(err)}`,
			},
		],
	};
}

// ------------------------------------------------------------------- server

/**
 * Sent to the client when it connects. Clients that support MCP server instructions (Claude Code, Claude Desktop and
 * others) add this to the agent's context, so the agent uses the tools without the user having to ask.
 */
const INSTRUCTIONS = `discord-ui renders Discord messages, embeds, components and modals as PNGs which perfectly match the Discord client.

Use it whenever you build or change Discord UI that users will see, even if the user didn't ask. Your objective is to make visually appealing, intuitive and unique designs.

For each key aspect of the user interface, render a preview in light and dark mode with realistic content. Then critique the image with the objective of improving visual appeal and ease of use, and render again. Once you believe the user will be ecstatic with the design, share the latest previews with them, with links to the image files.

Supported components:
- Messages: action rows, buttons, string, user, role, mentionable and channel selects, containers, sections, text displays, thumbnails, media galleries, files, separators, collapsibles, and overflow menus with menu action items.
- Modals: labels, text displays, text inputs, string, user, role, mentionable and channel selects, file uploads, radio groups, checkbox groups, checkboxes and color pickers.

Some of these are newer than your training data and may not be supported by every Discord library yet. Check that the user's library supports the ones you use; if not, tell the user and use an approach it supports, or suggest upgrading if a newer version does.`;

/** Appended to every render result so the loop continues even in clients that don't show the server instructions. */
const RENDER_NEXT_STEP =
	"Next: critique this render for visual appeal and ease of use, and render again until you believe the user will be ecstatic with the design. Then share the latest previews with them, with links to the image files.";

const server = new McpServer(
	{ name: "discord-ui", version: VERSION },
	{ instructions: INSTRUCTIONS },
);

server.registerTool(
	"render_messages",
	{
		title: "Render Discord messages",
		description:
			"Shows what one or more Discord messages will look like, as a PNG that matches the Discord client. Use it whenever you build or change " +
			"a message, embed or component layout a Discord user will see, even if the user didn't ask. Critique each render and refine the design, " +
			"then show the user the final PNG (its saved path is in the result). " +
			"Pass the exact API payload: content with Discord markdown, embeds, buttons and selects, Components V2 (containers, sections, " +
			"text displays, media galleries, separators, files, collapsibles, overflow menus), attachments, and ephemeral or slash command replies. Several messages render as a " +
			"channel, grouping consecutive messages by the same author. Pass several themes or widths to compare them side by side in one grid. " +
			"Also reports anything Discord would reject. For modals, use render_modal.",
		inputSchema: {
			messages: messagesSchema,
			theme: themesParam,
			width: widthParam,
			...renderOptionsShape,
			transparent: renderOptionsShape.transparent.describe(
				"Single image only: transparent background instead of the chat background.",
			),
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
			const {
				scale: _s,
				output_path: _o,
				include_html: _h,
				columns,
				labels,
				...opts
			} = args;
			const issues = messages.flatMap((m, i) =>
				issueLines(
					messages.length > 1 ? `messages[${i}]` : "the message",
					validateMessage(m.message),
				),
			);
			const what = plural(messages.length, "message");
			if (!grid) {
				return await renderAndRespond(
					(scale) =>
						renderMessages(messages, {
							...(opts as RenderOptions),
							theme: themes[0],
							width: widths[0],
							scale,
						}),
					args,
					(r) => `Rendered ${what}: ${r.width}x${r.height} CSS px.`,
					issues,
					"message",
				);
			}
			let panels: MatrixPanel[] = [];
			const {
				theme: _t,
				width: _w,
				transparent,
				...rest
			} = opts as RenderOptions;
			if (transparent) issues.push("transparent is ignored in a grid.");
			return await renderAndRespond(
				async (scale) => {
					const r = await renderMatrix(messages, {
						...rest,
						themes,
						widths,
						columns,
						labels,
						scale,
					});
					panels = r.panels;
					return r;
				},
				args,
				(r) =>
					`Rendered ${what} in ${panelSummary(panels)} (${r.width}x${r.height} CSS px).`,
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
			"Use it whenever you build or change a modal, even if the user didn't ask. Critique each render and refine the design, then show the " +
			"user the final PNG (its saved path is in the result). It draws the " +
			"title, app icon, Discord's submission warning, text displays, labels with text inputs, selects, file uploads, radio groups, checkbox " +
			"groups, checkboxes and color pickers, and the Cancel/Submit buttons. Pass the exact data of the type 9 response. Show validation errors with errors. " +
			"Pass several themes to compare them side by side. Also reports anything Discord would reject.",
		inputSchema: {
			modal: modalSchema,
			application: z
				.object({
					name: z
						.string()
						.optional()
						.describe(
							"App name, shown in the submission warning. Default 'Bot'.",
						),
					icon_url: z
						.string()
						.optional()
						.describe(
							"App icon URL or local file. Default: a Discord default avatar.",
						),
					id: z
						.string()
						.optional()
						.describe("App ID (picks the default avatar)."),
				})
				.optional()
				.describe("The app that opens the modal."),
			errors: z
				.record(z.string(), z.string())
				.optional()
				.describe(
					"Fields to show in Discord's error state, by custom_id, with the message. An empty string shows Discord's 'This field is required.'",
				),
			backdrop: z
				.boolean()
				.optional()
				.describe(
					"Show the modal over Discord's dimmed backdrop (default true), or alone on a transparent background.",
				),
			upload_limit: z
				.string()
				.optional()
				.describe(
					"Upload size limit in the file upload hint, e.g. '10 MB'. Default '20 MB'.",
				),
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
			const opts = {
				backdrop: args.backdrop,
				application: args.application,
				errors: args.errors,
				upload_limit: args.upload_limit,
				context: args.context,
			};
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
					const r = await renderModalMatrix(modal, {
						...opts,
						themes,
						columns: args.columns,
						labels: args.labels,
						scale,
					});
					panels = r.panels;
					return r;
				},
				args,
				(r) =>
					`Rendered ${what} in ${panelSummary(panels)} (${r.width}x${r.height} CSS px).`,
				issues,
				`${modal.custom_id || "modal"}-grid`,
			);
		} catch (err) {
			return errorResult(err);
		}
	},
);

server.registerPrompt(
	"design_discord_ui",
	{
		title: "Design Discord UI with live previews",
		description:
			"Design a Discord message, embed, component layout or modal with live previews.",
		argsSchema: {
			request: z
				.string()
				.describe(
					"What to build or improve, e.g. 'a /profile command reply with stats and buttons'.",
				),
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
						"Render it with the discord-ui tools, critique each render for visual appeal and ease of use, and refine it until the design is right. " +
						"Then show me the latest previews, with links to the image files.",
				},
			},
		],
	}),
);

async function main() {
	// dist/index.js is the server alone; dist/cli.js handles commands. Refuse
	// anything else rather than ignore it and sit waiting on stdin.
	const arg = process.argv[2];
	if (arg !== undefined && arg !== "serve") {
		console.error(
			`Unknown argument "${arg}". For setup, run: npx discord-ui-mcp init`,
		);
		process.exit(1);
	}
	if (arg === undefined && process.stdin.isTTY) {
		console.error(
			"This is the discord-ui MCP server, which your AI application starts for you.\n" +
				"To set it up, run: npx discord-ui-mcp init\n" +
				"To run the server in this terminal anyway, add the argument: serve",
		);
		process.exit(1);
	}
	const transport = new StdioServerTransport();
	await server.connect(transport);
	const shutdown = async () => {
		await closeBrowser().catch(() => {});
		process.exit(0);
	};
	process.on("SIGINT", shutdown);
	process.on("SIGTERM", shutdown);
	process.stdin.on("close", shutdown);
	console.error(`discord-ui MCP server ${VERSION} running on stdio`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
