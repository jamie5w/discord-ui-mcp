# discord-visualiser-mcp

[![GitHub stars](https://img.shields.io/github/stars/deluxejamie/discord-visualiser-mcp?style=flat&logo=github)](https://github.com/deluxejamie/discord-visualiser-mcp/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![MCP server](https://img.shields.io/badge/MCP-server-8A2BE2)](https://modelcontextprotocol.io)

An MCP server that shows your coding agent what a Discord message will actually look like, before your bot sends it.

If it saves you a few round trips to your test server, please [give it a star](https://github.com/deluxejamie/discord-visualiser-mcp). It helps other Discord developers find it.

> [!NOTE]
> This project is not affiliated with, endorsed by, or sponsored by Discord Inc. "Discord" is a trademark of Discord Inc. It is an independent MCP tool built to make developing for Discord much less painful.

## Why

Building anything visual for a Discord bot means a slow loop: change the embed or component JSON, restart the bot, run the command in a test server, look at it, notice the button row wraps badly on narrow screens, and go round again. Components V2 made layouts more capable and the loop longer.

Coding agents have it worse. They write message payloads all day but can't see Discord, so they guess at how a container, a media gallery or a section accessory will lay out, and you find out when it ships.

This server closes that loop. Give it the same payload you would send to Discord's API and it returns a PNG of the message as the Discord client draws it, plus a list of anything Discord would reject (too many components, a label over the limit, a missing `custom_id`). Your agent can render, look, fix and render again without touching a real channel.

## How close is it to Discord?

Close enough to trust for layout decisions. The renderer runs in Chromium, the same engine as the Discord desktop and web clients, with Discord's own fonts. Every size, gap and colour was measured from the live Discord client rather than eyeballed, and the test suite checks element positions against those measurements to within half a pixel.

It covers regular messages and markdown, embeds, legacy buttons and selects, Components V2 (containers, sections, media galleries, separators, files), slash command replies, ephemeral messages, modals, mentions, reactions and attachments. It renders all four base themes (Dark, Ash, Onyx, Light), every Nitro colour theme, and custom themes. See [what isn't rendered yet](#limitations).

## Quick start

Setup takes about five minutes. You only do it once.

### What you need

| | Required? | Notes |
|---|---|---|
| [Node.js](https://nodejs.org) 20 or newer | **Required** | Pick the LTS download. Check with `node -v` in a terminal. |
| Google Chrome or Microsoft Edge | **Required** | Most computers already have one, and the server finds it automatically. Windows always has Edge. |
| An MCP client | **Required** | For example Claude Code, Claude Desktop, Cursor or VS Code. |
| [Git](https://git-scm.com) | Optional | Only for downloading with `git clone`. You can use **Code › Download ZIP** on GitHub instead. |

### 1. Download and build

Open a terminal (on Windows, PowerShell) and run:

```sh
git clone https://github.com/deluxejamie/discord-visualiser-mcp.git
cd discord-visualiser-mcp
npm install
npm run build
```

If you downloaded the ZIP instead, extract it, open a terminal in the extracted folder, and run the last two commands.

### 2. Get Discord's fonts (recommended)

```sh
npm run fetch-fonts
```

This downloads Discord's gg sans fonts to your computer so text looks and wraps exactly as it does in Discord. You can skip it and everything still works, but text uses a fallback font and each render includes a warning saying so. The fonts belong to Discord, so this project doesn't include them; this step fetches your own copy.

### 3. Add it to your MCP client

You need the full path to `dist/index.js` inside the folder you downloaded, for example `C:\Users\you\discord-visualiser-mcp\dist\index.js` or `/home/you/discord-visualiser-mcp/dist/index.js`.

**Claude Code:** run this, with your path:

```sh
claude mcp add discord-visualiser -- node /full/path/to/discord-visualiser-mcp/dist/index.js
```

**Claude Desktop, Cursor and most other clients:** add this to the client's MCP settings file, with your path. (VS Code uses the same entry but under `"servers"` instead of `"mcpServers"`.) On Windows, write each `\` in the path as `\\`.

```json
{
  "mcpServers": {
    "discord-visualiser": {
      "command": "node",
      "args": ["/full/path/to/discord-visualiser-mcp/dist/index.js"]
    }
  }
}
```

Restart the client, then ask it something like "build a Components V2 welcome message for my bot and show me how it looks in light and dark theme."

It works? Please take a second to [star the repo](https://github.com/deluxejamie/discord-visualiser-mcp) so other Discord developers can find it.

### Optional settings

- **No Chrome or Edge?** Run `npx playwright install chromium` and the server will use that instead.
- **Use a specific browser:** set the environment variable `DISCORD_VISUALISER_CHROME` to the browser's executable.

## Tools

| Tool | What it does |
|---|---|
| `render_messages` | Renders one or more messages to a PNG, grouped as in a channel, with a summary of anything Discord would reject. Pass several themes or widths to compare them in one image. |
| `render_modal` | Renders a modal (the popup form opened by a modal interaction response), including error states, in one theme or several. |
| `validate` | Checks a message or a modal against Discord's limits and component rules without rendering it. |
| `list_themes` | Lists the built-in themes, the colour tokens a custom theme can override, and font status. |
| `compare_images` | Diffs two PNGs, for example a render and a screenshot of the real thing. |

A minimal call to `render_messages`:

```json
{
  "messages": [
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
      "author": { "name": "Deploy Bot" }
    }
  ],
  "theme": "ash",
  "width": 700
}
```

The full list of options, themes, custom theme tokens, local image files and mention context is in [docs/reference.md](docs/reference.md).

## Limitations

Not rendered yet, or approximated without being measured against Discord:

- Replies, polls, stickers, threads and compact message display.
- Modals are drawn at full height, unfocused, with their default values. Discord scrolls modals taller than the window (at most 800px) and focuses the first legacy text input.
- Your own reactions (`me`) styling, revealed spoilers, and spoilered media or containers.
- File icons other than text and archive files fall back to a plain document icon.
- Images served through Discord's media proxy can crop a pixel or two differently in galleries.
- UI strings such as "Yesterday at" and "Only you can see this" are always English. Dates and times do follow the locale.

Discord changes its client regularly, so small drifts will happen between recalibrations. If a render doesn't match what you see in Discord, please [open an issue](https://github.com/deluxejamie/discord-visualiser-mcp/issues) with the payload and a screenshot.

## Support the project

This is a free, independent project. The easiest way to support it is to **star the repo** on GitHub: stars help other bot developers find it, and they tell me it's worth keeping up to date with Discord's changes. Sharing it with your bot dev friends or server helps too.

[![Star history](https://api.star-history.com/svg?repos=deluxejamie/discord-visualiser-mcp&type=Date)](https://star-history.com/#deluxejamie/discord-visualiser-mcp&Date)

## Contributing

Bug reports, fixes and new Discord features are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the development setup, how fidelity is tested, and how to recalibrate the renderer after a Discord client update.

## License

[MIT](LICENSE). This covers the code in this repository. Discord's fonts, icons and visual design belong to Discord Inc. and are not licensed by this project; [NOTICE](NOTICE) lists the Discord assets in the code. Emoji are rendered with [Twemoji](https://github.com/jdecked/twemoji), whose graphics are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
