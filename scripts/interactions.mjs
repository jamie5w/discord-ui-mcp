#!/usr/bin/env node
/**
 * Registers test slash commands in a test server and answers them over the gateway, so
 * Discord shows interaction responses (ephemeral replies and "used /command" headers) that
 * can be measured. Runs until stopped (Ctrl+C) or for --seconds N.
 *
 * Reads BOT_TOKEN and TESTING_GUILD (or --guild <id>) from .env / the environment, and
 * TESTING_CHANNEL, TEST_USER and TEST_ROLE for the fixtures' {{...}} placeholders ({{BOT}} is the bot).
 *
 * Commands: one per fixture in test/fixtures with an `interaction` field, named after it and
 * answered with the fixture's message (e.g. /vis-ephemeral), and one per modal fixture in
 * test/fixtures/modals, answered by opening its modal (e.g. /vis-modal-text). Button presses
 * and modal submits get a short ephemeral reply.
 */
import { readdir, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
try {
  process.loadEnvFile(join(root, ".env"));
} catch {}
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const token = process.env.BOT_TOKEN;
const guild = arg("guild") ?? process.env.TESTING_GUILD;
const seconds = Number(arg("seconds") ?? 0);
if (!token || !guild) throw new Error("BOT_TOKEN and TESTING_GUILD (or --guild) are required");

const API = "https://discord.com/api/v10";
async function api(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json", "User-Agent": "DiscordBot (discord-visualiser-mcp, 0.1)" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return {};
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

const EPHEMERAL = 1 << 6;
const me = await api("GET", "/users/@me");
// Replies come from the fixtures that have an `interaction` field.
const fixtureDir = join(root, "test", "fixtures");
const fill = (raw) =>
  raw
    .replaceAll("{{CHANNEL}}", process.env.TESTING_CHANNEL ?? "")
    .replaceAll("{{BOT}}", me.id)
    .replaceAll("{{USER}}", process.env.TEST_USER ?? "")
    .replaceAll("{{ROLE}}", process.env.TEST_ROLE ?? "");
const jsonFiles = async (dir) => (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
/** Command name -> interaction callback (type 4: message reply, type 9: modal). */
const RESPONSES = {};
for (const f of await jsonFiles(fixtureDir)) {
  const fixture = JSON.parse(fill(await readFile(join(fixtureDir, f), "utf8")));
  if (fixture.interaction) RESPONSES[fixture.interaction.name] = { type: 4, data: fixture.message };
}
const modalDir = join(fixtureDir, "modals");
for (const f of await jsonFiles(modalDir)) {
  const fixture = JSON.parse(fill(await readFile(join(modalDir, f), "utf8")));
  RESPONSES[fixture.command] = { type: 9, data: fixture.modal };
}

await api(
  "PUT",
  `/applications/${me.id}/guilds/${guild}/commands`,
  Object.keys(RESPONSES).map((name) => ({ name, description: `Visualiser test reply: ${name}`, type: 1 })),
);
console.error(`registered ${Object.keys(RESPONSES).length} commands in guild ${guild}`);

const { url } = await api("GET", "/gateway/bot");
let seq = null;
let heartbeat;
const ws = new WebSocket(`${url}/?v=10&encoding=json`);
const send = (op, d) => ws.send(JSON.stringify({ op, d }));
ws.addEventListener("message", async (ev) => {
  const { op, d, s, t } = JSON.parse(ev.data);
  if (s != null) seq = s;
  if (op === 10) {
    heartbeat = setInterval(() => send(1, seq), d.heartbeat_interval);
    send(2, { token, intents: 0, properties: { os: process.platform, browser: "discord-visualiser-mcp", device: "discord-visualiser-mcp" } });
  } else if (op === 0 && t === "READY") {
    console.error(`connected as ${d.user.username}; waiting for commands`);
  } else if (op === 0 && t === "INTERACTION_CREATE") {
    const response =
      d.type === 2
        ? RESPONSES[d.data.name]
        : d.type === 3
          ? { type: 4, data: { flags: EPHEMERAL, content: `You pressed \`${d.data.custom_id}\`.` } }
          : d.type === 5
            ? { type: 4, data: { flags: EPHEMERAL, content: `Submitted \`${d.data.custom_id}\`.` } }
            : undefined;
    if (!response) return;
    try {
      await api("POST", `/interactions/${d.id}/${d.token}/callback`, response);
      if (response.type === 9) {
        console.log(JSON.stringify({ command: d.data.name, modal: response.data.custom_id }));
        return;
      }
      const msg = await api("GET", `/webhooks/${d.application_id}/${d.token}/messages/@original`);
      console.log(JSON.stringify({ command: d.data.name ?? d.data.custom_id, message_id: msg.id }));
    } catch (err) {
      console.error(`reply failed: ${err.message}`);
    }
  } else if (op === 7 || op === 9) {
    console.error(`gateway asked to reconnect (op ${op}); exiting`);
    process.exit(1);
  }
});
ws.addEventListener("close", (ev) => {
  clearInterval(heartbeat);
  console.error(`gateway closed: ${ev.code} ${ev.reason}`);
  process.exit(ev.code === 1000 ? 0 : 1);
});
if (seconds > 0) setTimeout(() => ws.close(1000), seconds * 1000);
