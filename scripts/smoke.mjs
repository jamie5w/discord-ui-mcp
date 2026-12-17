// Smoke test: starts the built server over stdio and calls each tool.
// Usage: npm run build && node scripts/smoke.mjs [outDir]
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { writeFileSync } from "node:fs";
const repo = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"), out = process.argv[2] ?? "out";
const client = new Client({ name: "test", version: "1" });
await client.connect(new StdioClientTransport({ command: "node", args: [repo + "/dist/index.js"] }));
const tools = await client.listTools();
console.log("tools:", tools.tools.map(t => t.name).join(", "));
const r = await client.callTool({ name: "render_message", arguments: {
  message: { content: "Hello **world** <@1>", components: [{ type: 1, components: [{ type: 2, style: 1, label: "Go", custom_id: "go" }, { type: 2, style: 5, label: "Docs", url: "https://discord.com" }] }],
    embeds: [{ title: "Status", description: "All systems operational", color: 0x57f287, fields: [{ name: "Uptime", value: "99.9%", inline: true }, { name: "Latency", value: "42ms", inline: true }] }] },
  author: { name: "Status Bot", bot: true }, theme: "light", width: 600, output_path: out + "/mcp-light.png", context: { users: { "1": { name: "Jamie" } } } } });
console.log(r.content.map(c => c.type === "text" ? c.text : `[image ${c.data.length} b64]`).join("\n"));
const bad = await client.callTool({ name: "validate_message", arguments: { message: { flags: 32768, content: "x", components: [{ type: 9, components: [{ type: 10, content: "a" }] }] } } });
console.log(bad.content[0].text);
const th = await client.callTool({ name: "list_themes", arguments: {} });
console.log(th.content[0].text.slice(0, 300), "...", JSON.parse(th.content[0].text).fonts);
const custom = await client.callTool({ name: "render_message", arguments: { message: { flags: 32768, components: [{ type: 17, accent_color: 0xeb459e, components: [{ type: 10, content: "## Custom theme\nWith a pink accent" }] }] }, theme: { base: "onyx", tokens: { "container-bg": "#1b0f2a", "bogus": "#fff" } }, width: 500, output_path: out + "/mcp-custom.png" } });
console.log(custom.content.filter(c => c.type === "text").map(c => c.text).join("\n"));
await client.close();
