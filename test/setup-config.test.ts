import { describe, expect, it } from "vitest";
import { jsonHasServer, tomlHasServer, upsertJsonServer, upsertTomlServer } from "../src/setup/config-files.js";

const server = { command: "npx", args: ["-y", "discord-visualiser-mcp", "serve"] };
const entry = { command: server.command, args: server.args };

describe("upsertJsonServer", () => {
  it("creates a config when there is no file", () => {
    expect(JSON.parse(upsertJsonServer(undefined, "mcpServers", "discord-visualiser", entry))).toEqual({
      mcpServers: { "discord-visualiser": entry },
    });
  });

  it("keeps other servers and settings", () => {
    const before = JSON.stringify({ theme: "dark", mcpServers: { other: { command: "x" } } });
    const after = JSON.parse(upsertJsonServer(before, "mcpServers", "discord-visualiser", entry));
    expect(after).toEqual({ theme: "dark", mcpServers: { other: { command: "x" }, "discord-visualiser": entry } });
  });

  it("replaces an earlier entry", () => {
    const before = JSON.stringify({ servers: { "discord-visualiser": { command: "node", args: ["old.js"] } } });
    const after = JSON.parse(upsertJsonServer(before, "servers", "discord-visualiser", entry));
    expect(after.servers["discord-visualiser"]).toEqual(entry);
  });

  it("accepts an empty file and a byte order mark", () => {
    expect(jsonHasServer(upsertJsonServer("  \n", "mcpServers", "a", entry), "mcpServers", "a")).toBe(true);
    expect(jsonHasServer(upsertJsonServer("\uFEFF{}", "mcpServers", "a", entry), "mcpServers", "a")).toBe(true);
  });

  it("refuses files it can't safely rewrite", () => {
    expect(() => upsertJsonServer('{ // comment\n "servers": {} }', "servers", "a", entry)).toThrow();
    expect(() => upsertJsonServer("[]", "servers", "a", entry)).toThrow();
    expect(() => upsertJsonServer('{"servers": 3}', "servers", "a", entry)).toThrow();
  });
});

describe("upsertTomlServer", () => {
  it("appends a table and keeps the rest of the file", () => {
    const before = 'model = "o3"\n\n[mcp_servers.other]\ncommand = "x"\n';
    const after = upsertTomlServer(before, "discord-visualiser", server);
    expect(after).toBe(
      'model = "o3"\n\n[mcp_servers.other]\ncommand = "x"\n\n' +
        '[mcp_servers.discord-visualiser]\ncommand = "npx"\nargs = ["-y", "discord-visualiser-mcp", "serve"]\n',
    );
  });

  it("replaces an earlier table and its sub-tables, wherever they are", () => {
    const before =
      '[mcp_servers.discord-visualiser]\ncommand = "node"\nargs = ["old.js"]\n\n' +
      '[mcp_servers.discord-visualiser.env]\nA = "1"\n\n[mcp_servers.other]\ncommand = "x"\n';
    const after = upsertTomlServer(before, "discord-visualiser", server);
    expect(after).not.toContain("old.js");
    expect(after).not.toContain("A = ");
    expect(after).toContain('[mcp_servers.other]\ncommand = "x"');
    expect(after.match(/\[mcp_servers\.discord-visualiser\]/g)).toHaveLength(1);
    expect(tomlHasServer(after, "discord-visualiser")).toBe(true);
  });

  it("escapes Windows paths", () => {
    const after = upsertTomlServer(undefined, "discord-visualiser", { command: "C:\\Program Files\\nodejs\\node.exe", args: [] });
    expect(after).toContain('command = "C:\\\\Program Files\\\\nodejs\\\\node.exe"');
  });

  it("doesn't match servers with a longer name", () => {
    expect(tomlHasServer('[mcp_servers.discord-visualiser-2]\ncommand = "x"\n', "discord-visualiser")).toBe(false);
  });
});
