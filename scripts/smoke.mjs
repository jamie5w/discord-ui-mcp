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
const instructions = client.getInstructions() ?? "";
if (!instructions.includes("WHEN TO USE IT")) throw new Error("server instructions missing");
console.log(`instructions: ${instructions.length} chars`);
const prompts = await client.listPrompts();
console.log("prompts:", prompts.prompts.map(p => p.name).join(", "));
const auto = await client.callTool({ name: "render_messages", arguments: { messages: [{ message: { content: "Auto-saved preview" } }] } });
const autoText = auto.content.filter(c => c.type === "text").map(c => c.text).join("\n");
if (!/Saved PNG to .+\.png/.test(autoText)) throw new Error("render without output_path was not saved");
console.log(autoText);
const r = await client.callTool({ name: "render_messages", arguments: {
  messages: [{ message: { content: "Hello **world** <@1>", components: [{ type: 1, components: [{ type: 2, style: 1, label: "Go", custom_id: "go" }, { type: 2, style: 5, label: "Docs", url: "https://discord.com" }] }],
    embeds: [{ title: "Status", description: "All systems operational", color: 0x57f287, fields: [{ name: "Uptime", value: "99.9%", inline: true }, { name: "Latency", value: "42ms", inline: true }] }] },
  author: { name: "Status Bot" } }], theme: "light", width: 600, output_path: out + "/mcp-light.png", context: { users: { "1": { name: "Jamie" } } } } });
console.log(r.content.map(c => c.type === "text" ? c.text : `[image ${c.data.length} b64]`).join("\n"));
const bad = await client.callTool({ name: "validate", arguments: { message: { flags: 32768, content: "x", components: [{ type: 9, components: [{ type: 10, content: "a" }] }] } } });
console.log(bad.content[0].text);
const th = await client.callTool({ name: "list_themes", arguments: {} });
console.log(th.content[0].text.slice(0, 300), "...", JSON.parse(th.content[0].text).fonts);
const custom = await client.callTool({ name: "render_messages", arguments: { messages: [{ message: { flags: 32768, components: [{ type: 17, accent_color: 0xeb459e, components: [{ type: 10, content: "## Custom theme\nWith a pink accent" }] }] } }], theme: { base: "onyx", tokens: { "container-bg": "#1b0f2a", "bogus": "#fff" } }, width: 500, output_path: out + "/mcp-custom.png" } });
console.log(custom.content.filter(c => c.type === "text").map(c => c.text).join("\n"));
const modal = await client.callTool({ name: "render_modal", arguments: {
  modal: { custom_id: "report", title: "Report a bug", components: [
    { type: 10, content: "Tell us what went wrong." },
    { type: 18, label: "Summary", component: { type: 4, custom_id: "summary", style: 1, placeholder: "One line" } },
    { type: 18, label: "Severity", component: { type: 21, custom_id: "sev", options: [{ label: "Low", value: "low", default: true }, { label: "High", value: "high" }] } },
  ] },
  application: { name: "Status Bot" }, errors: { summary: "" }, theme: "sunset", output_path: out + "/mcp-modal.png" } });
console.log(modal.content.filter(c => c.type === "text").map(c => c.text).join("\n"));
const grid = await client.callTool({ name: "render_messages", arguments: { messages: [{ message: { content: "Hello" } }, { message: { content: "Hi!" }, author: { name: "Jamie", bot: false } }], theme: "base", width: [420, 800], output_path: out + "/mcp-grid.png" } });
console.log(grid.content.filter(c => c.type === "text").map(c => c.text).join("\n"));
const modalGrid = await client.callTool({ name: "render_modal", arguments: { modal: { custom_id: "m", title: "Feedback", components: [{ type: 18, label: "Thoughts", component: { type: 4, custom_id: "t", style: 2 } }] }, theme: ["dark", "light", "mint-apple"], output_path: out + "/mcp-modal-grid.png" } });
console.log(modalGrid.content.filter(c => c.type === "text").map(c => c.text).join("\n"));
const badModal = await client.callTool({ name: "validate", arguments: { modal: { custom_id: "m", title: "x".repeat(50), components: [{ type: 2, style: 1, label: "No", custom_id: "b" }] } } });
console.log(badModal.content[0].text);
await client.close();
