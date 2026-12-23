/**
 * Theme colour tokens, measured from the Discord web client (visual refresh, December 2026)
 * by reading the computed colour of each UI element under each theme class, with CSS transitions
 * turned off (scripts/calibration/discord-page-helpers.js, measureBaseThemes).
 *
 * Token names are this project's own; each maps to one visual role in the renderer.
 */

import { PRESETS, PRESET_MODAL_TOKENS, flattenBackground, parsePresetTokens } from "./theme-presets.js";

export const TOKEN_DESCRIPTIONS = {
  "bg-chat": "Chat/message list background (with a gradient: a solid stand-in used where a flat colour is needed)",
  "bg-gradient": "Colour theme gradient behind the chat (CSS image), or none",
  "bg-overlay": "Colour laid over bg-gradient in the chat area",
  "text-default": "Message body text",
  "text-strong": "Usernames, headings, embed titles and field names",
  "text-muted": "Block quotes, select placeholders",
  "text-subtext": "-# subtext",
  "header-secondary": "Message header text",
  timestamp: "Message header timestamp",
  "text-link": "Links",
  "mention-bg": "Mention pill background",
  "mention-fg": "Mention pill text",
  "ts-bg": "<t:...> timestamp pill background",
  "code-bg": "Inline code and code block background",
  "code-border": "Inline code and code block border",
  "codeblock-fg": "Code block default text",
  "hl-keyword": "Syntax: keyword",
  "hl-operator": "Syntax: operator",
  "hl-number": "Syntax: number/literal",
  "hl-function": "Syntax: function/title",
  "hl-string": "Syntax: string",
  "hl-comment": "Syntax: comment",
  "spoiler-bg": "Hidden spoiler background (text, media, files and containers)",
  "spoiler-revealed-bg": "Revealed spoiler background (text, media, files and containers)",
  "spoiler-warning-bg": "\"Spoiler\" pill on hidden media, files and containers",
  "spoiler-warning-fg": "\"Spoiler\" pill text",
  "quote-bar": "Block quote bar",
  "bot-tag-bg": "APP tag background",
  "bot-tag-fg": "APP tag text",
  "embed-bg": "Embed background",
  "embed-border": "Embed border",
  "embed-default-accent": "Embed left bar when no colour is set",
  "btn-primary-bg": "Primary button background",
  "btn-primary-border": "Primary button border",
  "btn-primary-fg": "Primary button text",
  "btn-secondary-bg": "Secondary/link button background",
  "btn-secondary-border": "Secondary/link button border",
  "btn-secondary-fg": "Secondary/link button text",
  "btn-success-bg": "Success button background",
  "btn-success-border": "Success button border",
  "btn-success-fg": "Success button text",
  "btn-danger-bg": "Danger button background",
  "btn-danger-border": "Danger button border",
  "btn-danger-fg": "Danger button text",
  "select-bg": "Select menu background",
  "select-border": "Select menu border",
  "select-fg": "Select menu text and chevron",
  "select-placeholder": "Select menu placeholder",
  "input-placeholder": "Searchable select (user/role/channel) placeholder",
  "container-bg": "Components V2 container background",
  "container-border": "Components V2 container border",
  divider: "Components V2 separator line",
  "img-placeholder": "Image placeholder while loading",
  "mentioned-bg": "Background of a message that mentions the viewer",
  "mentioned-bar": "Left bar of a message that mentions the viewer",
  "ephemeral-bg": "Background of an ephemeral message",
  "ephemeral-bar": "Left bar of an ephemeral message",
  "command-bg": "Command name chip in the \"used /command\" line",
  "command-fg": "Command name chip text",
  "select-chip-bg": "Chosen-value tags and pills in multi-select menus",
  "modal-bg": "Modal background",
  "menu-bg": "Overflow menu (popout) background",
  "menu-border": "Overflow menu (popout) outer border",
  "modal-scrim": "Dimmed layer behind a modal",
  "modal-close": "Modal close (X) icon",
  "warning-border": "Border of the modal's submission warning",
  "text-danger": "Required asterisk and error text in modals",
  "control-border": "Unchecked radio and checkbox border",
  "control-on-border": "Checked radio and checkbox border",
  "radio-off-bg": "Unchecked radio button fill",
  "checkbox-off-bg": "Unchecked checkbox fill",
} as const;

export type ThemeToken = keyof typeof TOKEN_DESCRIPTIONS;
export type ThemeTokens = Record<ThemeToken, string>;

// Columns: dark, ash, onyx, light
const TABLE: Record<ThemeToken, [string, string, string, string]> = {
  "bg-chat": ["#323339", "#1a1a1e", "#000000", "#fbfbfb"],
  "bg-gradient": ["none", "none", "none", "none"],
  "bg-overlay": ["transparent", "transparent", "transparent", "transparent"],
  "text-default": ["#f3f3f4", "#efeff1", "#d4d5d8", "#2e2e34"],
  "text-strong": ["#ffffff", "#fbfbfb", "#dcdcdf", "#28282d"],
  "text-muted": ["#c5c6ca", "#abacb2", "#96979e", "#595a63"],
  "text-subtext": ["#c5c6ca", "#abacb2", "#96979e", "#595a63"],
  "header-secondary": ["#abacb2", "#96979e", "#81828a", "#6c6d76"],
  timestamp: ["#9d9ea5", "#81828a", "#73747d", "#70717a"],
  "text-link": ["#76aff6", "#4d96ee", "#2781e7", "#006dd4"],
  "mention-bg": ["#5864f23d", "#5864f23d", "#5864f23d", "#5864f23d"],
  "mention-fg": ["#cdd7ff", "#a9bbff", "#8ca0fd", "#2e3c88"],
  "ts-bg": ["#9595a229", "#9595a229", "#9696a033", "#9595a229"],
  "code-bg": ["#5966f214", "#5966f214", "#5966f214", "#4d66e60a"],
  "code-border": ["#9696a033", "#9696a033", "#96969f3d", "#9696a066"],
  "codeblock-fg": ["#ffffff", "#e4e4e6", "#c9cace", "#36373e"],
  "hl-keyword": ["#ffbdb9", "#ff9691", "#f67774", "#a9232e"],
  "hl-operator": ["#ffcfcd", "#ffaba6", "#fc8884", "#971d28"],
  "hl-number": ["#fcc0a1", "#efa275", "#e18752", "#963b03"],
  "hl-function": ["#bccaff", "#9db0ff", "#8195fb", "#404eb1"],
  "hl-string": ["#96dda9", "#73c48b", "#57af74", "#006734"],
  "hl-comment": ["#b3b3b9", "#999aa1", "#888991", "#696a73"],
  "spoiler-bg": ["#7d7e87", "#666770", "#595a63", "#8f9097"],
  // The same in every base and colour theme.
  "spoiler-revealed-bg": ["#97979f1f", "#97979f1f", "#97979f1f", "#97979f1f"],
  "spoiler-warning-bg": ["#00000099", "#00000099", "#00000099", "#00000099"],
  "spoiler-warning-fg": ["#e4e4e6", "#e4e4e6", "#e4e4e6", "#e4e4e6"],
  "quote-bar": ["#595a63", "#474851", "#383940", "#c5c6ca"],
  "bot-tag-bg": ["#5865f2", "#5865f2", "#5865f2", "#5865f2"],
  "bot-tag-fg": ["#ffffff", "#ffffff", "#ffffff", "#ffffff"],
  "embed-bg": ["#393a41", "#242429", "#0a0a0c", "#ffffff"],
  "embed-border": ["#94949c1f", "#94949c1f", "#9696a033", "#97979e47"],
  "embed-default-accent": ["#9696a033", "#9696a033", "#96969f3d", "#9696a066"],
  "btn-primary-bg": ["#5865f2", "#5865f2", "#5865f2", "#5865f2"],
  "btn-primary-border": ["#ffffff14", "#ffffff14", "#ffffff14", "#ffffff14"],
  "btn-primary-fg": ["#ffffff", "#ffffff", "#ffffff", "#ffffff"],
  "btn-secondary-bg": ["#94949c1f", "#94949c1f", "#94949c1f", "#94949c1f"],
  "btn-secondary-border": ["#9999990a", "#9999990a", "#9595a229", "#9696a033"],
  "btn-secondary-fg": ["#ffffff", "#fbfbfb", "#dcdcdf", "#28282d"],
  "btn-success-bg": ["#008545", "#008545", "#008545", "#008545"],
  "btn-success-border": ["#ffffff14", "#ffffff14", "#ffffff14", "#ffffff14"],
  "btn-success-fg": ["#ffffff", "#ffffff", "#ffffff", "#ffffff"],
  "btn-danger-bg": ["#d22d39", "#d22d39", "#d22d39", "#d22d39"],
  "btn-danger-border": ["#ffffff14", "#ffffff14", "#ffffff14", "#ffffff14"],
  "btn-danger-fg": ["#ffffff", "#ffffff", "#ffffff", "#ffffff"],
  "select-bg": ["#00000014", "#0000001f", "#0000001f", "#00000005"],
  "select-border": ["#9696a033", "#9696a033", "#95959e3a", "#9696a066"],
  "select-fg": ["#f3f3f4", "#efeff1", "#d4d5d8", "#2e2e34"],
  "select-placeholder": ["#c5c6ca", "#abacb2", "#96979e", "#595a63"],
  "input-placeholder": ["#a4a5ab", "#8f9097", "#7d7e87", "#696a73"],
  "container-bg": ["#393a41", "#242429", "#0a0a0c", "#ffffff"],
  "container-border": ["#94949c1f", "#94949c1f", "#9696a033", "#97979e47"],
  divider: ["#9696a033", "#9696a033", "#96969f3d", "#96969f3d"],
  "img-placeholder": ["#36373e", "#202024", "#000000", "#fbfbfb"],
  "mentioned-bg": ["#f8a30014", "#f8a30014", "#f8a30014", "#f8a30014"],
  "mentioned-bar": ["#fcb529", "#ea9800", "#ce8100", "#945300"],
  "ephemeral-bg": ["#5865f20d", "#5865f20d", "#5865f20d", "#5865f20d"],
  "ephemeral-bar": ["#5865f2", "#5865f2", "#5865f2", "#5865f2"],
  "command-bg": ["#5865f23d", "#5865f23d", "#5865f23d", "#5865f23d"],
  "command-fg": ["#76aff6", "#4d96ee", "#2781e7", "#006dd4"],
  "select-chip-bg": ["#36373e", "#202024", "#000000", "#fbfbfb"],
  // Modals (measured with the test fixtures in test/fixtures/modals).
  "modal-bg": ["#393a41", "#242429", "#0a0a0c", "#ffffff"],
  "menu-bg": ["#3c3d45", "#28282d", "#121214", "#ffffff"],
  "menu-border": ["#97979f1f", "#97979f1f", "#97979f33", "#97979f47"],
  "modal-scrim": ["#000000b8", "#000000b8", "#000000b8", "#00000085"],
  "modal-close": ["#c5c6ca", "#abacb2", "#96979e", "#595a63"],
  "warning-border": ["#f8a30052", "#f8a30052", "#f8a300b8", "#f8a3005c"],
  "text-danger": ["#ffa09b", "#f87e7a", "#eb5f5e", "#b92733"],
  "control-border": ["#97979fa3", "#97979fa3", "#97979fa3", "#84858d"],
  "control-on-border": ["#97979f1f", "#97979f1f", "#97979f33", "#97979f47"],
  "radio-off-bg": ["#00000014", "#00000014", "#00000014", "#97979f0a"],
  "checkbox-off-bg": ["#00000014", "#00000014", "#00000014", "#0000000a"],
};

export const BUILTIN_THEMES = ["dark", "ash", "onyx", "light"] as const;
export const THEME_NAMES: [string, ...string[]] = [...BUILTIN_THEMES, ...Object.keys(PRESETS)];
export type BuiltinTheme = (typeof BUILTIN_THEMES)[number];

export const THEME_INFO: Record<BuiltinTheme, string> = {
  dark: "Discord's Dark theme",
  ash: "Discord's Ash theme (darker grey; the default dark theme for many users)",
  onyx: "Discord's Onyx theme (near-black, formerly Midnight)",
  light: "Discord's Light theme",
};

export function builtinTokens(theme: BuiltinTheme): ThemeTokens {
  const i = BUILTIN_THEMES.indexOf(theme);
  return Object.fromEntries(Object.entries(TABLE).map(([k, v]) => [k, v[i]])) as ThemeTokens;
}

export function isThemeName(name: string): boolean {
  return (BUILTIN_THEMES as readonly string[]).includes(name) || Object.hasOwn(PRESETS, name);
}

/** Describes a built-in theme or colour theme preset. */
export function themeInfo(name: string): { label: string; description: string; base?: BuiltinTheme; gradient?: string } {
  if ((BUILTIN_THEMES as readonly string[]).includes(name)) {
    return { label: name[0].toUpperCase() + name.slice(1), description: THEME_INFO[name as BuiltinTheme] };
  }
  const p = PRESETS[name];
  if (!p) return { label: name, description: "Unknown theme" };
  return {
    label: p.label,
    description: `Discord Nitro colour theme "${p.label}"${p.note ? ` (${p.note.toLowerCase()})` : ""}, ${p.base === "light" ? "light" : "dark"}`,
    base: p.base,
    gradient: p.gradient,
  };
}

/** Token values of a built-in theme or colour theme preset. */
export function themeTokens(name: string): ThemeTokens {
  if ((BUILTIN_THEMES as readonly string[]).includes(name)) return builtinTokens(name as BuiltinTheme);
  const p = PRESETS[name];
  if (!p) throw new Error(`Unknown theme "${name}". Themes: ${THEME_NAMES.join(", ")}.`);
  const measured = { ...parsePresetTokens(p.tokens), ...parsePresetTokens(PRESET_MODAL_TOKENS[name] ?? "") } as Partial<ThemeTokens>;
  return {
    ...builtinTokens(p.base),
    ...measured,
    "command-bg": measured["mention-bg"]!,
    "command-fg": measured["text-link"]!,
    "bg-chat": flattenBackground(p.gradient, p.overlay),
    "bg-gradient": p.gradient,
    "bg-overlay": p.overlay,
  };
}

export type ThemeInput = string | { base?: string; tokens?: Partial<Record<string, string>> };

export interface ResolvedTheme {
  base: string;
  tokens: ThemeTokens;
  /** Token keys that were supplied but are not known. */
  unknownTokens: string[];
}

export function resolveTheme(input: ThemeInput | undefined): ResolvedTheme {
  if (input === undefined) return { base: "dark", tokens: builtinTokens("dark"), unknownTokens: [] };
  if (typeof input === "string") return { base: input, tokens: themeTokens(input), unknownTokens: [] };
  const base = input.base ?? "dark";
  const tokens = themeTokens(base);
  const unknownTokens: string[] = [];
  for (const [k, v] of Object.entries(input.tokens ?? {})) {
    if (v === undefined) continue;
    if (k in tokens) tokens[k as ThemeToken] = v;
    else unknownTokens.push(k);
  }
  return { base, tokens, unknownTokens };
}
