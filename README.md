# discord-visualiser-mcp

A stdio MCP server that renders Discord messages to PNG images that match the Discord client. Use it to let coding agents and other tools see the messages, embeds and components they build before sending them to Discord.

It renders with Chromium, the engine Discord itself runs on, using Discord's own fonts and CSS values measured from the live Discord client. The layout regression tests check rendered element positions against measurements from Discord to within half a pixel.

## What it renders

- **Messages:** author header with avatar, APP tag and timestamp; grouping of consecutive messages; `(edited)`; reactions; attachments (images as galleries, text files as previews, other files as file cards).
- **Interactions:** the "*user* used /command" line on slash command replies, ephemeral messages ("Only you can see this • Dismiss message"), and the highlight on messages that mention the viewer (which also wins on an ephemeral reply that mentions you, as in Discord).
- **Markdown:** headings, `-#` subtext, bold/italic/underline/strikethrough, spoilers, inline code, code blocks with syntax highlighting, quotes (`>` and `>>>`), lists, masked links, URLs, user mentions, role mentions in the role's colour, channel mentions, `@everyone`, slash command mentions, `<t:…>` timestamps, unicode and custom emoji (including jumbo emoji).
- **Embeds:** colour bar, author, title, description, inline and full-width fields, thumbnail, image, footer and timestamp, and Discord's merging of same-URL embeds into a 4-image gallery.
- **Legacy components:** action rows, all button styles (with emoji, link icon, disabled), string selects (placeholder, the selected option, or tags for several) and user/role/mentionable/channel selects, including `default_values` (an inline value with a clear button, or removable pills when `max_values` is over 1).
- **Components V2:** containers (accent colour), text displays, sections with button or thumbnail accessories, media galleries (every 1–10 item layout), separators (both spacings, with or without a divider) and files.
- **Themes:** Discord's Dark, Ash, Onyx and Light themes, all 22 Nitro colour themes plus the limited-time Vice City theme (gradient backgrounds included), or a custom theme that overrides any colour token.

## Setup

Requires Node.js 20+ and Google Chrome, Microsoft Edge or Playwright's Chromium.

```sh
npm install
npm run fetch-fonts   # downloads Discord's gg sans / gg mono fonts to a local cache
npm run build
```

`fetch-fonts` reads the font files from Discord's web client into your user cache directory (outside the repository, since the fonts are Discord's and must not be redistributed). Without them the server still works but uses fallback fonts, so text widths and wrapping will differ; render results then include a warning.

Browser selection: set `DISCORD_VISUALISER_CHROME` to a Chromium executable, or the server tries installed Chrome, then Edge, then Playwright's Chromium (`npx playwright install chromium`).

### Adding it to an MCP client

Claude Code:

```sh
claude mcp add discord-visualiser -- node /path/to/discord-visualiser-mcp/dist/index.js
```

Other clients (JSON config):

```json
{
  "mcpServers": {
    "discord-visualiser": { "command": "node", "args": ["/path/to/discord-visualiser-mcp/dist/index.js"] }
  }
}
```

## Tools

| Tool | What it does |
|---|---|
| `render_message` | Renders one message payload. Returns the PNG plus a summary, including anything Discord would reject. |
| `render_conversation` | Renders up to 50 messages as a channel, grouping consecutive messages by the same author. |
| `render_matrix` | Renders the same messages once per theme and width, side by side in one labelled image. |
| `validate_message` | Checks a payload against Discord's limits and component rules without rendering. |
| `list_themes` | Lists built-in themes, the colour tokens a custom theme can override, and font status. |
| `compare_images` | Compares two PNGs (for example a render and a screenshot of Discord) and returns the difference. |

`message` is the payload exactly as sent to Discord's API: `content`, `embeds`, `components`, `attachments`, `flags` (`32768` for Components V2) and optionally `reactions`.

Per message you can also pass `mentioned` (the viewer is mentioned, so the message is highlighted) and `interaction` (`{ "name": "ping", "user": { "name": "Jamie", "color": "#e91e63" } }` for the "used /ping" line). Set flag `64` in `message.flags` for an ephemeral message.

Render options: `theme`, `width` (default 800), `scale` (pixel ratio), `padding`, `transparent`, `locale` (default `en-US`), `time_zone` (default `UTC`), `now`, `reveal_spoilers`, `context` and `output_path`.

`context` supplies what Discord would look up: names for `<@user>`, `<@&role>` (with colour) and `<#channel>` mentions (also used for select `default_values`, where a user can have an `avatar_url`), custom emoji URLs, and URLs (or data URLs) for `attachment://` files.

### Example

```json
{
  "message": {
    "flags": 32768,
    "components": [
      {
        "type": 17,
        "accent_color": 5793266,
        "components": [
          { "type": 10, "content": "## Deploy finished\nAll checks passed." },
          { "type": 14, "divider": true, "spacing": 1 },
          { "type": 1, "components": [{ "type": 2, "style": 5, "label": "Open logs", "url": "https://example.com" }] }
        ]
      }
    ]
  },
  "author": { "name": "Deploy Bot", "bot": true },
  "theme": "ash",
  "width": 700
}
```

### Comparing themes and widths

`render_matrix` takes the same `messages` as `render_conversation` and lays out one panel per theme, with one row per width:

```json
{ "messages": [{ "message": { "content": "Hello" } }], "themes": "base", "widths": [800, 420] }
```

`themes` is a list of theme names or custom themes, or a set: `base` (Dark, Ash, Onyx, Light; the default), `colour` (the 23 colour themes) or `all`. `columns` sets the panels per row (default: up to 4), and `labels: false` hides the panel labels. Up to 40 panels.

### Themes

`dark`, `ash`, `onyx` and `light` are Discord's base themes. The Nitro colour themes are `mint-apple`, `citrus-sherbert`, `retro-raincloud`, `hanami`, `sunrise`, `candyfloss`, `lofi-vibes`, `desert-khaki`, `sunset`, `chroma-glow`, `forest`, `crimson-moon`, `midnight-blurple`, `mars`, `dusk`, `under-the-sea`, `retro-storm`, `neon-nights`, `strawberry-lemonade`, `aurora`, `sepia` and `blurple-twilight`, plus `vice-city`. In Discord a colour theme's gradient spans the whole window; here it spans the rendered image.

### Custom themes

```json
{ "theme": { "base": "dark", "tokens": { "bg-chat": "#101014", "embed-bg": "#1c1c22", "text-link": "#00b0f4" } } }
{ "theme": { "base": "dark", "tokens": { "bg-gradient": "linear-gradient(135deg, #ff0080, #7928ca)", "bg-overlay": "#000000b3" } } }
```

Any theme can be the `base`, colour themes included. Call `list_themes` with `include_tokens` for every token and its value in each theme.

## How fidelity is kept

All sizes, spacing and colours come from the live Discord client: fixtures in `test/fixtures` are posted to a test channel by a bot, then the real elements' computed styles and positions are measured in the browser. `test/geometry.test.ts` holds those measurements and fails if the renderer drifts.

To recalibrate after a Discord update:

1. Put `BOT_TOKEN`, `TESTING_CHANNEL` and `TESTING_GUILD` in `.env` (a bot in a private test server). For the mention fixtures also set `TEST_USER` (your test account) and `TEST_ROLE` (a coloured, mentionable role that account has).
2. `npm run send-fixtures` posts every fixture (with uploads, reactions and edits) to the channel. Fixtures with an `interaction` field are slash command replies: run `npm run interactions`, which registers a test command for each and answers it, then use the commands from your test account.
3. Measure the elements in the Discord client and update `test/geometry.test.ts`, `src/render/styles.ts` and `src/themes.ts`.
4. `npm test` and `npx tsx scripts/measure.ts <fixture> <selector…>` compare the renderer.

`npm run render -- <outDir> [theme] [width]` renders every fixture to PNG for a visual check.

## Known gaps

These are not rendered yet, or are approximations that were not measured against Discord:

- Replies, polls, stickers, threads, modals and compact message display.
- Your-own-reaction (`me`) styling, revealed spoilers and spoilered media or containers.
- File icons other than text and archive files use a blank document icon.
- Images Discord serves through its media proxy can be cropped a pixel or two differently in galleries.
- UI text ("Yesterday at", "Only you can see this") is English in every locale; dates and times follow the locale.
