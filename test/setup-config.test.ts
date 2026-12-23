import { describe, expect, it } from "vitest";
import { jsonHasServer, tomlHasServer, upsertJsonServer, upsertTomlServer } from "../src/setup/config-files.js";

const server = { command: "npx", args: ["-y", "discord-ui-mcp", "serve"] };
const entry = { command: server.command, args: server.args };

describe("upsertJsonServer", () => {
  it("creates a config when there is no file", () => {
    expect(JSON.parse(upsertJsonServer(undefined, "mcpServers", "discord-ui", entry))).toEqual({
      mcpServers: { "discord-ui": entry },
    });
  });

  it("keeps other servers and settings", () => {
    const before = JSON.stringify({ theme: "dark", mcpServers: { other: { command: "x" } } });
    const after = JSON.parse(upsertJsonServer(before, "mcpServers", "discord-ui", entry));
    expect(after).toEqual({ theme: "dark", mcpServers: { other: { command: "x" }, "discord-ui": entry } });
  });

  it("replaces an earlier entry", () => {
    const before = JSON.stringify({ servers: { "discord-ui": { command: "node", args: ["old.js"] } } });
    const after = JSON.parse(upsertJsonServer(before, "servers", "discord-ui", entry));
    expect(after.servers["discord-ui"]).toEqual(entry);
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
    const after = upsertTomlServer(before, "discord-ui", server);
    expect(after).toBe(
      'model = "o3"\n\n[mcp_servers.other]\ncommand = "x"\n\n' +
        '[mcp_servers.discord-ui]\ncommand = "npx"\nargs = ["-y", "discord-ui-mcp", "serve"]\n',
    );
  });

  it("replaces an earlier table and its sub-tables, wherever they are", () => {
    const before =
      '[mcp_servers.discord-ui]\ncommand = "node"\nargs = ["old.js"]\n\n' +
      '[mcp_servers.discord-ui.env]\nA = "1"\n\n[mcp_servers.other]\ncommand = "x"\n';
    const after = upsertTomlServer(before, "discord-ui", server);
    expect(after).not.toContain("old.js");
    expect(after).not.toContain("A = ");
    expect(after).toContain('[mcp_servers.other]\ncommand = "x"');
    expect(after.match(/\[mcp_servers\.discord-ui\]/g)).toHaveLength(1);
    expect(tomlHasServer(after, "discord-ui")).toBe(true);
  });

  it("escapes Windows paths", () => {
    const after = upsertTomlServer(undefined, "discord-ui", { command: "C:\\Program Files\\nodejs\\node.exe", args: [] });
    expect(after).toContain('command = "C:\\\\Program Files\\\\nodejs\\\\node.exe"');
  });

  it("doesn't match servers with a longer name", () => {
    expect(tomlHasServer('[mcp_servers.discord-ui-2]\ncommand = "x"\n', "discord-ui")).toBe(false);
  });
});

describe("renamed servers", () => {
  it("removes the old JSON entry when adding the new one", () => {
    const before = JSON.stringify({ mcpServers: { "discord-visualiser": { command: "node" }, other: { command: "x" } } });
    const after = JSON.parse(upsertJsonServer(before, "mcpServers", "discord-ui", entry, ["discord-visualiser"]));
    expect(after).toEqual({ mcpServers: { other: { command: "x" }, "discord-ui": entry } });
  });

  it("removes the old TOML table when adding the new one", () => {
    const before = '[mcp_servers.discord-visualiser]\ncommand = "node"\n\n[mcp_servers.other]\ncommand = "x"\n';
    const after = upsertTomlServer(before, "discord-ui", server, ["discord-visualiser"]);
    expect(tomlHasServer(after, "discord-visualiser")).toBe(false);
    expect(tomlHasServer(after, "discord-ui")).toBe(true);
    expect(after).toContain('[mcp_servers.other]\ncommand = "x"');
  });
});

describe("isRegistrySpec", () => {
  it("treats versions and tags as the npm registry", async () => {
    const { isRegistrySpec } = await import("../src/setup/clients.js");
    for (const spec of [undefined, "*", "latest", "^0.2.0", "0.2.0"]) expect(isRegistrySpec(spec)).toBe(true);
  });

  it("treats tarballs, folders, git and URLs as local sources", async () => {
    const { isRegistrySpec } = await import("../src/setup/clients.js");
    for (const spec of [
      "file:../../../discord-ui-mcp-0.2.0.tgz",
      "file:C:\\Users\\me\\discord-ui-mcp",
      "./discord-ui-mcp-0.2.0.tgz",
      "C:\\Users\\me\\discord-ui-mcp-0.2.0.tgz",
      "github:jamie5w/discord-ui-mcp",
      "git+https://github.com/jamie5w/discord-ui-mcp.git",
      "https://example.com/discord-ui-mcp.tgz",
    ]) expect(isRegistrySpec(spec)).toBe(false);
  });
});
