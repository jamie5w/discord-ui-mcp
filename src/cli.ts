#!/usr/bin/env node
/**
 * Entry point for the `discord-ui-mcp` command.
 *
 * AI applications (MCP clients) start it with piped stdin, which runs the server. In a terminal
 * with no arguments it runs the guided installer instead. Nothing here may
 * write to stdout before the server starts: stdout carries the MCP protocol.
 */
const HELP = `Usage: discord-ui-mcp [command]

Commands:
  init           Guided setup: browser, Discord's font, AI applications, test render
                   --yes              accept the defaults without asking
                   --skip-fonts       don't download Discord's fonts
                   --install-browser  with --yes, download Chromium if no browser is found
                   --apps <ids>       comma-separated: claude-code, claude-desktop,
                                      cursor, vscode, windsurf, codex
  doctor         Check the browser, font and AI application setup without changing anything
  fetch-fonts    Download Discord's fonts to the local cache [--out <dir>] [--force]
  serve          Run the MCP server on stdio (what AI applications start)

With no command, runs the server when started by an AI application, or init in a terminal.`;

function flag(args: string[], name: string): boolean {
  return args.includes(name);
}

function option(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  if (i === -1) return undefined;
  const value = args[i + 1];
  if (!value || value.startsWith("--")) throw new Error(`${name} needs a value`);
  return value;
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    console.log(HELP);
    return;
  }

  if (command === "serve" || (command === undefined && !process.stdin.isTTY)) {
    await import("./index.js");
    return;
  }

  switch (command) {
    case undefined:
    case "init":
    case "setup": {
      const { runInit } = await import("./setup/init.js");
      const clients = option(args, "--apps") ?? option(args, "--clients");
      await runInit({
        yes: flag(args, "--yes") || flag(args, "-y"),
        skipFonts: flag(args, "--skip-fonts"),
        installBrowser: flag(args, "--install-browser"),
        clients: clients?.split(",").map((c) => c.trim()).filter(Boolean),
      });
      return;
    }
    case "doctor": {
      const { runDoctor } = await import("./setup/init.js");
      process.exitCode = (await runDoctor()) ? 0 : 1;
      return;
    }
    case "fetch-fonts": {
      const { fetchFonts } = await import("./setup/fetch-fonts.js");
      const result = await fetchFonts({ out: option(args, "--out"), force: flag(args, "--force"), log: console.log });
      console.log(`\n${result.faces} font faces ready in ${result.dir}`);
      return;
    }
    case "--version":
    case "-v": {
      const { VERSION } = await import("./version.js");
      console.log(VERSION);
      return;
    }
    case "help":
    case "--help":
    case "-h":
      console.log(HELP);
      return;
    default:
      console.error(`Unknown command: ${command}\n\n${HELP}`);
      process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
