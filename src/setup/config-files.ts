/** Pure helpers that add or replace one MCP server entry in a client's config file text. */

export interface ServerCommand {
  command: string;
  args: string[];
}

/**
 * Adds or replaces `name` under `key` ("mcpServers" for most clients, "servers"
 * for VS Code) in a JSON config, keeping every other setting. `text` is the
 * current file content, or undefined when the file doesn't exist yet. Throws
 * if the file isn't plain JSON (for example JSON with comments), so the
 * caller can fall back to showing the snippet instead of rewriting the file.
 */
export function upsertJsonServer(
  text: string | undefined,
  key: string,
  name: string,
  entry: Record<string, unknown>,
  /** Older names of the same server, removed so it isn't registered twice. */
  remove: string[] = [],
): string {
  const trimmed = text?.replace(/^\uFEFF/, "").trim();
  let config: Record<string, unknown> = {};
  if (trimmed) {
    const parsed: unknown = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("the file is not a JSON object");
    config = parsed as Record<string, unknown>;
  }
  const existing = config[key];
  if (existing !== undefined && (!existing || typeof existing !== "object" || Array.isArray(existing))) {
    throw new Error(`"${key}" is not an object`);
  }
  const servers = { ...(existing as Record<string, unknown> | undefined) };
  for (const old of remove) delete servers[old];
  config[key] = { ...servers, [name]: entry };
  return JSON.stringify(config, null, 2) + "\n";
}

/** True when the JSON config text already has `name` under `key`. */
export function jsonHasServer(text: string | undefined, key: string, name: string): boolean {
  try {
    const config = JSON.parse(text?.replace(/^\uFEFF/, "") ?? "");
    return !!config?.[key] && typeof config[key] === "object" && name in config[key];
  } catch {
    return false;
  }
}

function tomlKey(name: string): string {
  return /^[A-Za-z0-9_-]+$/.test(name) ? name : JSON.stringify(name);
}

/** Matches a table header for `[mcp_servers.<name>]` or any of its sub-tables. */
function tomlHeader(name: string): RegExp {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^\\s*\\[\\s*mcp_servers\\s*\\.\\s*(?:${esc(name)}|"${esc(name)}")\\s*(?:\\.[^\\]]*)?\\]\\s*(?:#.*)?$`);
}

/** Adds or replaces the `[mcp_servers.<name>]` table (Codex's config.toml), keeping everything else. */
export function upsertTomlServer(text: string | undefined, name: string, server: ServerCommand, remove: string[] = []): string {
  const headers = [name, ...remove].map(tomlHeader);
  const lines = (text ?? "").replace(/\r\n/g, "\n").split("\n");
  const kept: string[] = [];
  let skipping = false;
  for (const line of lines) {
    if (/^\s*\[/.test(line)) skipping = headers.some((h) => h.test(line));
    if (!skipping) kept.push(line);
  }
  while (kept.length && kept[kept.length - 1].trim() === "") kept.pop();
  const block = [
    `[mcp_servers.${tomlKey(name)}]`,
    `command = ${JSON.stringify(server.command)}`,
    `args = [${server.args.map((a) => JSON.stringify(a)).join(", ")}]`,
  ];
  return [...kept, ...(kept.length ? [""] : []), ...block, ""].join("\n");
}

/** True when the TOML text already has an `[mcp_servers.<name>]` table. */
export function tomlHasServer(text: string | undefined, name: string): boolean {
  const header = tomlHeader(name);
  return (text ?? "").split(/\r?\n/).some((line) => header.test(line));
}
