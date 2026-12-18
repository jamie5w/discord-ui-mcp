# Reference

Everything the tools accept. For setup, see the [README](../README.md).

## Message input

`message` is the payload exactly as you would send it to Discord's API: `content`, `embeds`, `components`, `attachments`, `flags` (`32768` for Components V2, `64` for ephemeral) and optionally `reactions`.

Per message you can also pass:

- `author`: who sent the message: `name`, `avatar_url`, `id` (picks the default avatar), `bot` (shows the APP tag) and `color` (name colour). Defaults to an app called "Bot".
- `mentioned`: the viewer is mentioned, so the message gets the mention highlight.
- `interaction`: adds the "*user* used /command" line of a slash command reply, for example `{ "name": "ping", "user": { "name": "Jamie", "color": "#e91e63" } }`.

## Render options

| Option | Default | Notes |
|---|---|---|
| `theme` | `dark` | A theme name or a [custom theme](#custom-themes). |
| `width` | `800` | Width of the chat area in CSS pixels, from 200 to 4000. |
| `scale` | `1` | Pixel ratio of the PNG, from 0.5 to 4. Use `2` for retina-sharp images. |
| `padding` | `16` | Space above and below the messages. |
| `transparent` | | Transparent background instead of the theme's. |
| `locale` | `en-US` | Locale for dates and times, for example `en-GB`. |
| `time_zone` | `UTC` | IANA time zone for timestamps. |
| `now` | current time | ISO time to treat as now, for relative and "Today at" timestamps. |
| `reveal_spoilers` | | Shows spoilered text. |
| `context` | | What Discord would look up. See [Context](#context). |
| `output_path` | | Also writes the PNG to this path. |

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

A text input in an action row (1) also renders, because Discord still accepts it, but it is deprecated.

| Option | Default | Notes |
|---|---|---|
| `application` | | `{ "name", "icon_url", "id" }` of the app, shown by the title and in "This form will be submitted to *name*". |
| `errors` | | Fields to show in the error state, by `custom_id`: `{ "summary": "Too short." }`. An empty string shows Discord's "This field is required." |
| `backdrop` | `true` | Draws the dimmed chat behind the modal. With `false` the modal is drawn alone on a transparent background. |
| `upload_limit` | `20 MB` | The size in the file upload hint. |
| `theme`, `scale`, `context`, `output_path` | | As for messages. `context` names the users, roles and channels in select default values. |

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

`validate_modal` checks the same `modal` without rendering it.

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
- **Modals:** title with app icon, the submission warning, text displays, labels with descriptions and required markers, short and paragraph text inputs (paragraphs grow with their value, as in Discord), every select type, file uploads, radio groups, checkbox groups, checkboxes, error states, and the Cancel and Submit buttons.
- **Components V2:** containers with accent colour, text displays, sections with button or thumbnail accessories, media galleries (every 1 to 10 item layout), separators (both spacings, with or without a divider) and files.

## Comparing themes and widths

`render_matrix` takes the same `messages` as `render_conversation` and lays out one panel per theme, one row per width:

```json
{ "messages": [{ "message": { "content": "Hello" } }], "themes": "base", "widths": [800, 420] }
```

`themes` is a list of theme names or custom themes, or a set: `base` (Dark, Ash, Onyx, Light; the default), `colour` (the 23 colour themes) or `all`. `columns` sets the panels per row (default up to 4), and `labels: false` hides the panel labels. Up to 40 panels.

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

Call `list_themes` with `include_tokens` for every token and its value in each theme.

## Environment variables

| Variable | Purpose |
|---|---|
| `DISCORD_VISUALISER_CHROME` | Path to the Chromium-based browser to render with. |
| `DISCORD_VISUALISER_FONT_DIR` | Where `fetch-fonts` writes, and the server reads, Discord's fonts. Defaults to your user cache directory. |
