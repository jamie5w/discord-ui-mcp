# discord-ui-mcp

[![GitHub stars](https://img.shields.io/github/stars/jamie5w/discord-ui-mcp?style=flat&logo=github)](https://github.com/jamie5w/discord-ui-mcp/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js 20.12+](https://img.shields.io/badge/node-%3E%3D20.12-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![MCP server](https://img.shields.io/badge/MCP-server-8A2BE2)](https://modelcontextprotocol.io)

AI tools can't see the Discord UI they build. That leaves you with cluttered designs and the tedious task of testing every change in Discord. This MCP server lets them preview messages and modals as images that perfectly match the Discord client to tighten the feedback loop and allow them to reason about design themselves.

![A captcha reply with five emoji tiles in Dark, Light, Sunset and Mint Apple. In Dark and Sunset the translucent tiles are clearly visible; in Light and Mint Apple they almost disappear and the highlighted tile becomes a grey box](docs/images/generated-image.png)

> [!NOTE]
> This project is not affiliated with, endorsed by, or sponsored by Discord Inc. "Discord" is a trademark of Discord Inc.

## Quick start

You need [Node.js](https://nodejs.org) 20.12 or newer. Open a terminal (PowerShell on Windows) and run:

```sh
npx discord-ui-mcp init
```

The setup configures discord-ui-mcp directly in the AI tools you already use (Claude Code, Claude Desktop, Cursor, VS Code, Windsurf and Codex). It also:

- **Checks for a browser.** We use the Chromium rendering engine to draw each message, mimicking the environment in which Discord messages are rendered. It runs in the background and no windows are opened. Windows always has Edge; if you have no Chromium browser, the setup offers to download one (about 100 MB).
- **Downloads Discord's font.** Discord's gg sans font makes text look and wrap like Discord. It can't be bundled, so the setup downloads your own copy.
- **Renders a test message** to check everything works.

Start a new chat and work on user-facing features for Discord as usual. It previews them as it builds them.

It covers markdown, embeds, buttons and selects, Components V2 (containers, sections, text displays, thumbnails, media galleries, separators, files, collapsibles and overflow menus), modals (text inputs, selects, file uploads, radio groups, checkboxes and color pickers), slash command replies, ephemeral messages, mentions, reactions, attachments and spoilers, in every Discord theme. Sizes and colours are measured from the live Discord client. See [limitations](#limitations).

**Please take a second to [star the repo](https://github.com/jamie5w/discord-ui-mcp) so other Discord developers can find it.**

Run `npx discord-ui-mcp doctor` any time to check your setup, or `npx discord-ui-mcp --help` for the other commands.

<details>
<summary>Set it up by hand instead</summary>

**1. A browser.** Google Chrome or Microsoft Edge is picked up automatically. Otherwise, download a Chromium build (about 100 MB):

```sh
npx playwright-core install chromium --only-shell
```

To use another Chromium-based browser, set `DISCORD_UI_CHROME` to its executable.

**2. Discord's font.** Download your own copy into your user cache:

```sh
npx discord-ui-mcp fetch-fonts
```

**3. Add the server to your AI application.** For Claude Code, run `claude mcp add -s user discord-ui -- npx -y discord-ui-mcp serve`. For other AI applications, add this to their MCP settings (VS Code uses `"servers"` instead of `"mcpServers"`):

```json
{
	"mcpServers": {
		"discord-ui": {
			"command": "npx",
			"args": ["-y", "discord-ui-mcp", "serve"]
		}
	}
}
```

On Windows, use `"command": "cmd"` and put `"/c", "npx"` at the start of `args`.

**4. Check it.** Run `npx discord-ui-mcp doctor`, then restart your AI application.

**From a clone instead of npm.** Clone and build the repository:

```sh
git clone https://github.com/jamie5w/discord-ui-mcp.git
cd discord-ui-mcp
npm install
npm run fetch-fonts
npm run build
```

Then, in step 3, point your AI application at the build instead of `npx`: use `"command": "node"` and `"args": ["/path/to/discord-ui-mcp/dist/cli.js", "serve"]`, or for Claude Code run `claude mcp add -s user discord-ui -- node /path/to/discord-ui-mcp/dist/cli.js serve`. Run `git pull && npm install && npm run build` to update.

</details>

## Support the project

[![Star history](https://api.star-history.com/svg?repos=jamie5w/discord-ui-mcp&type=Date)](https://star-history.com/#jamie5w/discord-ui-mcp&Date)

## Contributing

Contributions and feedback are extremely welcome! Shoot me a message on discord ([@trustfunds](https://discord.com/users/501777482282958850)) or submit a PR. [CONTRIBUTING.md](CONTRIBUTING.md) explains the development setup, how fidelity is tested, and how to recalibrate the renderer after a Discord client update.

## License

This project is licenced under [MIT](LICENSE), which covers the code in this repository. Discord's fonts, icons and visual design belong to Discord Inc. and are not licensed by this project; [NOTICE](NOTICE) lists the Discord assets in the code. **Do not use Discord's intellectual property for commercial purposes**.

Emojis are rendered with [Twemoji](https://github.com/jdecked/twemoji), whose graphics are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
