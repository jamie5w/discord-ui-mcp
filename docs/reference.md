# Reference

Everything the tools accept. For setup, see the [README](../README.md).

## Messages

`render_messages` takes `messages`, a list of 1 to 50 messages. One message renders on its own; several render as a channel, with consecutive messages from the same author grouped under one header.

Each item has `message`, which is the payload exactly as you would send it to Discord's API: `content`, `embeds`, `components`, `attachments`, `flags` (`32768` for Components V2, `64` for ephemeral, `4` to suppress embeds). It can also have `reactions`, which aren't part of a send payload but are drawn under the message: `[{ "emoji": { "name": "👍" }, "count": 3, "me": true }]`.

Each item can also have:

- `author`: who sent the message: `name`, `avatar_url`, `id` (picks the default avatar), `bot` (shows the APP tag; default `true`, so pass `false` for a user) and `color` (name colour). Defaults to an app called "Bot".
- `mentioned`: the viewer is mentioned, so the message gets the mention highlight.
- `timestamp`: ISO time the message was sent. Default: now.
- `edited`: shows the `(edited)` marker.
- `grouped`: forces grouping with the previous message (`true`) or a new header (`false`).
- `interaction`: adds the "*user* used /command" line of a slash command reply, for example `{ "name": "ping", "user": { "name": "Jamie", "color": "#e91e63" } }`.

## Render options

| Option | Default | Notes |
|---|---|---|
| `theme` | `dark` | A theme name or a [custom theme](#custom-themes). A list of themes or a set renders a [comparison grid](#comparing-themes-and-widths). |
| `width` | `800` | Width of the chat area in CSS pixels, from 200 to 4000. A list of widths renders a [comparison grid](#comparing-themes-and-widths). |
| `scale` | `1` | Pixel ratio of the PNG, from 0.5 to 4. Use `2` for retina-sharp images. |
| `padding` | `16` | Space above and below the messages. |
| `transparent` | | Transparent background instead of the theme's. Single images only. |
| `locale` | `en-US` | Locale for dates and times, for example `en-GB`. |
| `time_zone` | `UTC` | IANA time zone for timestamps. |
| `now` | current time | ISO time to treat as now, for relative and "Today at" timestamps. |
| `reveal_spoilers` | | Shows every [spoiler](#spoilers) revealed. |
| `context` | | What Discord would look up. See [Context](#context). |
| `output_path` | | Where to write the PNG. Default: a new file in `discord-ui-mcp/previews` in the system temp folder (or `DISCORD_UI_PREVIEW_DIR`). The result gives the path. |
| `include_html` | | Also returns the HTML used to render, without the fonts. |

An image too large for MCP clients to show inline (over about 3.5 MB or 7680 px a side) is returned as a smaller preview, and the full image is written to the saved file.

## Modals

`render_modal` takes `modal`, the data of a `MODAL` (type 9) interaction response exactly as you would send it: `custom_id`, `title` and 1 to 5 `components`. A component is a Text Display (10) or a Label (18) with `label`, optional `description` and one `component`:

| Type | Component |
|---|---|
| 4 | Text input, `style` 1 (short) or 2 (paragraph), with `placeholder`, `value`, `min_length`, `max_length`, `required` |
| 3, 5, 6, 7, 8 | String, user, role, mentionable and channel selects, with `options` or `default_values` |
| 19 | File upload, with `min_values` and `max_values` |
| 21 | Radio group, 2 to 10 `options`, at most one of them `default` |
| 22 | Checkbox group, 1 to 10 `options`, with `min_values` and `max_values` |
| 23 | Checkbox, with `default` |
| 28 | Color picker, with `default` (an RGB integer such as `5793266` for `#5865F2`) and `required` (default `true`; an optional picker with a colour shows a clear button) |

A text input in an action row (1) also renders, because Discord still accepts it, but it is deprecated.

| Option | Default | Notes |
|---|---|---|
| `application` | | `{ "name", "icon_url", "id" }` of the app, shown by the title and in "This form will be submitted to *name*". |
| `errors` | | Fields to show in the error state, by `custom_id`: `{ "summary": "Too short." }`. An empty string shows Discord's "This field is required." |
| `backdrop` | `true` | Draws the dimmed chat behind the modal. With `false` the modal is drawn alone on a transparent background. |
| `upload_limit` | `20 MB` | The size in the file upload hint. |
| `theme`, `scale`, `context`, `output_path`, `include_html` | | As for messages. `context` names the users, roles and channels in select default values. A list of themes renders a comparison grid. |

```json
{
  "modal": {
    "custom_id": "report",
    "title": "Report a bug",
    "components": [
      { "type": 18, "label": "Summary", "component": { "type": 4, "custom_id": "summary", "style": 1 } },
      { "type": 18, "label": "Steps to reproduce", "component": { "type": 4, "custom_id": "steps", "style": 2 } }
    ]
  },
  "application": { "name": "Bug Bot" },
  "theme": "ash"
}
```

## Context

`context` supplies the data Discord would fetch itself:

- Names for `<@user>`, `<@&role>` (with the role colour) and `<#channel>` mentions. These are also used for select `default_values`, where a user can have an `avatar_url`.
- URLs for custom emoji.
- URLs or data URLs for `attachment://` files.

## Local files

Anywhere an image URL goes (embed images, thumbnails and icons, media galleries, section thumbnails, attachments, avatars, `context.attachments`), a local file also works: an absolute path, a `file://` URL, or a path relative to the server's working directory. Local text files also get text previews.

## What's rendered

- **Messages:** author header with avatar, APP tag and timestamp; grouping of consecutive messages; `(edited)`; reactions; attachments (images as galleries, text files as previews, other files as file cards).
- **Interactions:** the "*user* used /command" line on slash command replies, ephemeral messages ("Only you can see this • Dismiss message"), and the mention highlight (which wins over the ephemeral highlight, as in Discord).
- **Markdown:** headings, `-#` subtext, bold, italic, underline, strikethrough, spoilers, inline code, code blocks with syntax highlighting, quotes (`>` and `>>>`), lists, masked links, URLs, user, role and channel mentions, `@everyone`, slash command mentions, `<t:…>` timestamps, unicode and custom emoji (including jumbo emoji).
- **Embeds:** colour bar, author, title, description, inline and full-width fields, thumbnail, image, footer and timestamp, and Discord's merging of same-URL embeds into a 4-image gallery.
- **Legacy components:** action rows, every button style (with emoji, link icon, disabled), string selects (placeholder, selected option, or tags for several) and user, role, mentionable and channel selects with `default_values`.
- **Modals:** title with app icon, the submission warning, text displays, labels with descriptions and required markers, short and paragraph text inputs (paragraphs grow with their value, as in Discord), every select type, file uploads, radio groups, checkbox groups, checkboxes, color pickers, error states, and the Cancel and Submit buttons.
- **Components V2:** containers with accent colour, text displays, sections with button, thumbnail or overflow menu accessories, thumbnail sizes, media galleries (every 1 to 10 item layout), separators (both spacings, with or without a divider), files, collapsibles and overflow menus (closed, or opened with `open`).
- **Spoilers:** see [Spoilers](#spoilers).

### Overflow menus, collapsibles and thumbnail sizes

These need the `IS_COMPONENTS_V2` flag (`32768`). They, and the Color Picker, are new (December 2026), so not every Discord library supports them yet; check yours before building with them.

- **Overflow menu (25):** `groups`, 1 to 8 groups of Menu Action Items (26), at most 8 items in all. A group can have a `label`. An item has `label`, `style` (`1` default, `2` danger, `3` link with `url`), `custom_id` (not on links), and optional `description`, `emoji` and `disabled`. It goes in an action row (up to 5 buttons and overflow menus combined) or in a section's `accessory`. Long group labels and descriptions wrap; long item labels are cut off. It renders as a square button; add `"open": true` to the overflow menu to draw its menu opened under the button. `open` isn't part of Discord's API, so `validate` warns about it; remove it before sending.
- **Collapsible (24):** `items`, 1 to 10 items, each with `label`, optional `description`, `expanded` (default `false`) and the `components` shown when it is expanded: action rows, sections, text displays, media galleries, files and separators. A collapsible goes at the top level or in a container, never in another collapsible.
- **Thumbnail `size`:** `0` large responsive (the default), `1` large, `2` medium responsive, `3` medium, `4` small: 85, 60 and 40 px. The responsive sizes drop a step (to 60 and 40 px) when a message is 576 px wide or less, as in Discord.

```json
{
  "flags": 32768,
  "components": [
    { "type": 1, "components": [
      { "type": 2, "style": 1, "label": "Mute", "custom_id": "mute" },
      { "type": 25, "open": true, "groups": [
        { "label": "Additional Actions", "components": [
          { "type": 26, "label": "Kick", "custom_id": "kick" },
          { "type": 26, "label": "Ban", "custom_id": "ban", "style": 2 }
        ]},
        { "components": [ { "type": 26, "label": "View History", "style": 3, "url": "https://example.com" } ] }
      ]}
    ]}
  ]
}
```

## Spoilers

Spoilers are marked the way Discord's API marks them:

| What | How |
|---|---|
| Text | `\|\|hidden\|\|` in any markdown |
| Attachments (images, text files, other files) | A `filename` starting with `SPOILER_`, `is_spoiler: true`, or `flags` with `8` (IS_SPOILER) |
| Components V2 | `spoiler: true` on a thumbnail, a media gallery item, a file or a container |

Hidden media, files and containers are blurred behind a "Spoiler" label, as in Discord. A Components V2 file is hidden completely rather than blurred, which is also what Discord does. With `reveal_spoilers: true`, every spoiler in the image is shown revealed.

## Comparing themes and widths

Pass several themes or widths and `render_messages` lays out one labelled panel per theme, with one row per width:

```json
{ "messages": [{ "message": { "content": "Hello" } }], "theme": "base", "width": [800, 420] }
```

`theme` can be a list of theme names or custom themes, or a set: `base` (Dark, Ash, Onyx, Light), `colour` (the 23 colour themes) or `all`. `columns` sets the panels per row (default up to 4), and `labels: false` hides the panel labels. Up to 40 panels.

`render_modal` takes the same `theme`, `columns` and `labels`, with one panel per theme:

```json
{ "modal": { "custom_id": "report", "title": "Report a bug", "components": [ ... ] }, "theme": ["dark", "light", "mint-apple"] }
```

## Validation

Both tools check the payload against Discord's API limits and component rules, and list anything Discord would reject (errors) or that is allowed but probably not intended (warnings) next to the image.

Discord IDs (emoji, user, role, channel, SKU and others) must be JSON strings, as the Discord API and discord.js send them. Numbers are rejected, because JSON numbers lose precision above 2^53 and the preview would use the wrong ID.

## Themes

`dark`, `ash`, `onyx` and `light` are Discord's base themes. The Nitro colour themes are `mint-apple`, `citrus-sherbert`, `retro-raincloud`, `hanami`, `sunrise`, `candyfloss`, `lofi-vibes`, `desert-khaki`, `sunset`, `chroma-glow`, `forest`, `crimson-moon`, `midnight-blurple`, `mars`, `dusk`, `under-the-sea`, `retro-storm`, `neon-nights`, `strawberry-lemonade`, `aurora`, `sepia` and `blurple-twilight`, plus the limited-time `vice-city`.

In Discord a colour theme's gradient spans the whole window. Here it spans the rendered image, so the colours at a given point differ slightly. This is intentional.

## Custom themes

Start from any theme, colour themes included, and override colour tokens:

```json
{ "theme": { "base": "dark", "tokens": { "bg-chat": "#101014", "embed-bg": "#1c1c22", "text-link": "#00b0f4" } } }
```

```json
{ "theme": { "base": "dark", "tokens": { "bg-gradient": "linear-gradient(135deg, #ff0080, #7928ca)", "bg-overlay": "#000000b3" } } }
```

The `tokens` description in the tool schema lists every token name. Each theme's values are in `src/themes.ts` (base themes) and `src/theme-presets.ts` (colour themes).

## Environment variables

| Variable | Purpose |
|---|---|
| `DISCORD_UI_CHROME` | Path to the Chromium-based browser to render with. |
| `DISCORD_UI_FONT_DIR` | Where `fetch-fonts` writes, and the server reads, Discord's fonts. Defaults to your user cache directory. |

The older `DISCORD_VISUALISER_*` names of these variables still work.
