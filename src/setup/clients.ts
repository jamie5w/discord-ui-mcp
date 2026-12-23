/** MCP clients the installer knows how to configure, and how to find their config files. */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, sep } from "node:path";
import { PACKAGE_NAME, PACKAGE_ROOT } from "../version.js";
import { jsonHasServer, tomlHasServer, upsertJsonServer, upsertTomlServer, type ServerCommand } from "./config-files.js";

/** The name the server is registered under in every client. */
export const SERVER_NAME = "discord-ui";

/** Names the server was registered under before the project was renamed; setup replaces them. */
const LEGACY_NAMES = ["discord-visualiser"];

const isWin = process.platform === "win32";
const isMac = process.platform === "darwin";

/**
 * How clients should start the server.
 *
 * - "npx": run from the npx cache (`npx -y discord-ui-mcp serve`). Used
 *   when the installer itself was started with npx, whose cache folder is
 *   temporary. Picks up new versions without reinstalling.
 * - "local": `node <this package>/dist/cli.js serve`. Used from a git clone or a
 *   global install, where the folder is permanent.
 */
export type LaunchMode = "npx" | "local";

export function detectLaunchMode(): LaunchMode {
  if (!PACKAGE_ROOT.includes(`${sep}_npx${sep}`)) return "local";
  // `npx -y discord-ui-mcp` in a client only works for the published package. When
  // setup was run from a tarball or folder (`npx ./discord-ui-mcp-x.tgz init`), point
  // clients at this copy instead, or they would ask npm for a version that isn't there.
  return isRegistrySpec(npxSpec()) ? "npx" : "local";
}

/** How npx was asked for this package, from the package.json npx writes in its cache folder. */
function npxSpec(): string | undefined {
  try {
    const manifest = JSON.parse(readFileSync(join(PACKAGE_ROOT, "..", "..", "package.json"), "utf8"));
    const spec = manifest.dependencies?.[PACKAGE_NAME];
    return typeof spec === "string" ? spec : undefined;
  } catch {
    return undefined;
  }
}

/** True for a version or tag from the npm registry, false for a file, folder, git or URL source. */
export function isRegistrySpec(spec: string | undefined): boolean {
  if (spec === undefined) return true;
  return !/^(file:|link:|git[+:]|github:|https?:|\.{0,2}[\\/]|[A-Za-z]:[\\/]|~)/.test(spec) && !/\.t(ar\.)?gz$/.test(spec);
}

export function serverCommand(mode: LaunchMode): ServerCommand {
  if (mode === "local") return { command: process.execPath, args: [join(PACKAGE_ROOT, "dist", "cli.js"), "serve"] };
  const npx = ["-y", PACKAGE_NAME, "serve"];
  // npx is a .cmd script on Windows, which clients can't start without a shell.
  return isWin ? { command: "cmd", args: ["/c", "npx", ...npx] } : { command: "npx", args: npx };
}

export interface ClientStatus {
  /** Whether the client seems to be installed. */
  found: boolean;
  /** Whether discord-ui is already set up in it. */
  configured: boolean;
  /** Config file or command used, for display. */
  where: string;
}

export interface Client {
  id: string;
  name: string;
  status(): Promise<ClientStatus>;
  /** Adds or replaces the server. Returns a one-line description of what changed. */
  configure(server: ServerCommand): Promise<string>;
  /** What to paste by hand if configure() fails. */
  manual(server: ServerCommand): string;
}

async function isDir(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function readText(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }
}

/** Writes `next`, keeping a .bak copy of an existing file first. */
async function writeWithBackup(path: string, previous: string | undefined, next: string): Promise<string> {
  await mkdir(dirname(path), { recursive: true });
  let note = "created";
  if (previous !== undefined) {
    await copyFile(path, `${path}.bak`);
    note = `updated (backup at ${path}.bak)`;
  }
  await writeFile(path, next);
  return `${path} ${note}`;
}

function configDir(): string {
  if (isWin) return process.env.APPDATA ?? join(homedir(), "AppData", "Roaming");
  if (isMac) return join(homedir(), "Library", "Application Support");
  return process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config");
}

function jsonSnippet(key: string, entry: Record<string, unknown>): string {
  return JSON.stringify({ [key]: { [SERVER_NAME]: entry } }, null, 2);
}

/** A client configured by one JSON file. `locate` returns the file, or undefined when the client isn't installed. */
function jsonClient(
  id: string,
  name: string,
  key: string,
  locate: () => Promise<string | undefined>,
  fallbackPath: string,
  entry: (s: ServerCommand) => Record<string, unknown> = (s) => ({ command: s.command, args: s.args }),
): Client {
  return {
    id,
    name,
    async status() {
      const path = await locate();
      if (!path) return { found: false, configured: false, where: fallbackPath };
      return { found: true, configured: jsonHasServer(await readText(path), key, SERVER_NAME), where: path };
    },
    async configure(server) {
      const path = (await locate()) ?? fallbackPath;
      const previous = await readText(path);
      const next = upsertJsonServer(previous, key, SERVER_NAME, entry(server), LEGACY_NAMES);
      return writeWithBackup(path, previous, next);
    },
    manual(server) {
      return `Add this to ${fallbackPath}:\n${jsonSnippet(key, entry(server))}`;
    },
  };
}

function quoteForShell(arg: string): string {
  if (!/[\s"&|<>^%]/.test(arg)) return arg;
  return `"${arg.replace(/"/g, '\\"')}"`;
}

/** Runs a command found on PATH (through the shell on Windows, where CLIs are often .cmd files). */
function run(cmd: string, args: string[]): { ok: boolean; output: string } {
  const r = isWin
    ? spawnSync([cmd, ...args].map(quoteForShell).join(" "), { shell: true, encoding: "utf8" })
    : spawnSync(cmd, args, { encoding: "utf8" });
  return { ok: r.status === 0, output: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
}

const claudeCode: Client = {
  id: "claude-code",
  name: "Claude Code",
  async status() {
    const found = run("claude", ["--version"]).ok;
    return { found, configured: found && run("claude", ["mcp", "get", SERVER_NAME]).ok, where: "claude mcp (user scope)" };
  },
  async configure(server) {
    // Replace earlier user-scope entries, including the name from before the rename; failing because there is none is fine.
    for (const name of [SERVER_NAME, ...LEGACY_NAMES]) run("claude", ["mcp", "remove", name, "-s", "user"]);
    const r = run("claude", ["mcp", "add", "-s", "user", SERVER_NAME, "--", server.command, ...server.args]);
    if (!r.ok) throw new Error(r.output || "claude mcp add failed");
    return "added with `claude mcp add` (user scope, all projects)";
  },
  manual(server) {
    return `Run:\nclaude mcp add -s user ${SERVER_NAME} -- ${[server.command, ...server.args].map(quoteForShell).join(" ")}`;
  },
};

/** Claude Desktop's config folder; the Microsoft Store build keeps it inside its package folder. */
async function claudeDesktopDir(): Promise<string | undefined> {
  const standard = join(configDir(), "Claude");
  if (await isDir(standard)) return standard;
  if (isWin) {
    const packages = join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "Packages");
    const entries = await readdir(packages).catch(() => [] as string[]);
    for (const entry of entries.filter((e) => e.startsWith("Claude_"))) {
      const dir = join(packages, entry, "LocalCache", "Roaming", "Claude");
      if (await isDir(dir)) return dir;
    }
  }
  return undefined;
}

const claudeDesktopFile = join(configDir(), "Claude", "claude_desktop_config.json");
const claudeDesktop = jsonClient(
  "claude-desktop",
  "Claude Desktop",
  "mcpServers",
  async () => {
    const dir = await claudeDesktopDir();
    return dir && join(dir, "claude_desktop_config.json");
  },
  claudeDesktopFile,
);

const cursorFile = join(homedir(), ".cursor", "mcp.json");
const cursor = jsonClient("cursor", "Cursor", "mcpServers", async () => ((await isDir(dirname(cursorFile))) ? cursorFile : undefined), cursorFile);

const vscodeUserDir = join(configDir(), "Code", "User");
const vscodeFile = join(vscodeUserDir, "mcp.json");
const vscode = jsonClient(
  "vscode",
  "VS Code",
  "servers",
  async () => ((await isDir(vscodeUserDir)) ? vscodeFile : undefined),
  vscodeFile,
  (s) => ({ type: "stdio", command: s.command, args: s.args }),
);

const windsurfDir = join(homedir(), ".codeium", "windsurf");
const windsurfFile = join(windsurfDir, "mcp_config.json");
const windsurf = jsonClient("windsurf", "Windsurf", "mcpServers", async () => ((await isDir(windsurfDir)) ? windsurfFile : undefined), windsurfFile);

const codexDir = process.env.CODEX_HOME ?? join(homedir(), ".codex");
const codexFile = join(codexDir, "config.toml");
const codex: Client = {
  id: "codex",
  name: "Codex",
  async status() {
    if (!(await isDir(codexDir))) return { found: false, configured: false, where: codexFile };
    return { found: true, configured: tomlHasServer(await readText(codexFile), SERVER_NAME), where: codexFile };
  },
  async configure(server) {
    const previous = await readText(codexFile);
    return writeWithBackup(codexFile, previous, upsertTomlServer(previous, SERVER_NAME, server, LEGACY_NAMES));
  },
  manual(server) {
    return `Add this to ${codexFile}:\n${upsertTomlServer(undefined, SERVER_NAME, server)}`;
  },
};

export const CLIENTS: Client[] = [claudeCode, claudeDesktop, cursor, vscode, windsurf, codex];

/** The config every other MCP client takes, for clients the installer doesn't know. */
export function genericSnippet(server: ServerCommand): string {
  return jsonSnippet("mcpServers", { command: server.command, args: server.args });
}
