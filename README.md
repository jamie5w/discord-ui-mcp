# discord-visualiser-mcp

[![GitHub stars](https://img.shields.io/github/stars/jamie5w/discord-visualiser-mcp?style=flat&logo=github)](https://github.com/jamie5w/discord-visualiser-mcp/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![MCP server](https://img.shields.io/badge/MCP-server-8A2BE2)](https://modelcontextprotocol.io)

Trying to build an application on Discord using Generative AI tools but find that they're actually quite bad at getting UI right? This MCP server gives LLMs the gift of sight, allowing them to see what Discord messages will look like *before* your bot sends it.

> [!NOTE]
> This project is not affiliated with, endorsed by, or sponsored by Discord Inc. "Discord" is a trademark of Discord Inc. It is an independent MCP tool built to make developing for Discord much less painful.

## Why

Building anything visual for a Discord bot means a slow loop: change the embed or component JSON, restart the bot, run the command in a test server, look at it, notice the button row wraps badly on narrow screens, and go round again. Components V2 made layouts more capable and the loop longer.

Coding agents have it worse. They write message payloads all day but can't see Discord, so they guess at how a container, a media gallery or a section accessory will lay out, and you find out when it ships.

The renderer is close enough to Discord's UI to trust it for layout decisions. The renderer runs in Chromium, the same engine as the Discord desktop and web clients, with Discord's own fonts. Every size, gap and colour was measured from the live Discord client rather than eyeballed, and the test suite checks element positions against those measurements to within half a pixel.

It covers regular messages and markdown, embeds, legacy buttons and selects, Components V2 (containers, sections, media galleries, separators, files), slash command replies, ephemeral messages, modals, mentions, reactions and attachments. It renders all four base themes (Dark, Ash, Onyx, Light), every Nitro colour theme, and custom themes. See [limitations](#limitations).

## Quick start

You need [Node.js](https://nodejs.org) 20 or newer. Open a terminal (PowerShell on Windows) and run:

```sh
npx discord-visualiser-mcp init
```

The setup adds the visualiser directly to the AI applications you already use (Claude Code, Claude Desktop, Cursor, VS Code, Windsurf and Codex), so there's nothing to configure by hand. Along the way it:

- **Checks for a browser.** Discord's app is built on Chromium, so the visualiser draws each message in Chrome or Edge to get Discord's exact layout and text wrapping. It runs in the background. Windows always has Edge; if you have neither, the setup offers to download Chromium (about 100 MB).
- **Downloads Discord's font.** Previews need Discord's gg sans font to look like Discord. It belongs to Discord, so it isn't bundled; the setup fetches your own copy. You can skip this, but text will use a fallback font.
- **Renders a test message** to check everything works.

Restart your AI application and ask for Discord messages as usual. It previews them as it builds them.

**Please take a second to [star the repo](https://github.com/jamie5w/discord-visualiser-mcp) so other Discord developers can find it.**

Run `npx discord-visualiser-mcp doctor` any time to check your setup, or `npx discord-visualiser-mcp --help` for the other commands.

<details>
<summary>Set it up by hand instead</summary>

For Claude Code, run `claude mcp add -s user discord-visualiser -- npx -y discord-visualiser-mcp serve`. For other AI applications, add this to their MCP settings (VS Code uses `"servers"` instead of `"mcpServers"`):

```json
{
  "mcpServers": {
    "discord-visualiser": {
      "command": "npx",
      "args": ["-y", "discord-visualiser-mcp", "serve"]
    }
  }
}
```

On Windows, use `"command": "cmd"` and put `"/c", "npx"` at the start of `args`.

</details>

## What your agent does with it

The server tells the agent how to use it as soon as it connects (through MCP server instructions, which Claude Code, Claude Desktop and most other AI applications pass on). Whenever the agent builds or changes a message, embed, component layout or modal that Discord users will see, it:

1. Renders it with realistic content.
2. Fixes anything hard to read, cluttered or that Discord would reject, and renders again until it looks right.
3. Checks it in light and dark themes, then asks if you want to see the Nitro colour themes or others.
4. Shows you the final preview of each message or modal when it's done. Every render is saved as a PNG (in your temp folder unless the agent picks a path), so there's always a file to open.

To ask for this explicitly, use the `design_discord_ui` prompt (in Claude Code, `/mcp__discord-visualiser__design_discord_ui`).

## Tools

| Tool | What it does |
|---|---|
| `render_messages` | Renders one or more messages to a PNG, grouped as in a channel, with a summary of anything Discord would reject. Pass several themes or widths to compare them in one image. |
| `render_modal` | Renders a modal (the popup form opened by a modal interaction response), including error states, in one theme or several. |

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

Discord changes its client regularly, so small drifts will happen between recalibrations. If a render doesn't match what you see in Discord, please [open an issue](https://github.com/jamie5w/discord-visualiser-mcp/issues) with the payload and a screenshot.

## Support the project

[![Star history](https://api.star-history.com/svg?repos=jamie5w/discord-visualiser-mcp&type=Date)](https://star-history.com/#jamie5w/discord-visualiser-mcp&Date)

## Contributing

Bug reports, fixes and new Discord features are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the development setup, how fidelity is tested, and how to recalibrate the renderer after a Discord client update.

## License

[MIT](LICENSE). This covers the code in this repository. Discord's fonts, icons and visual design belong to Discord Inc. and are not licensed by this project; [NOTICE](NOTICE) lists the Discord assets in the code. Emoji are rendered with [Twemoji](https://github.com/jdecked/twemoji), whose graphics are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
