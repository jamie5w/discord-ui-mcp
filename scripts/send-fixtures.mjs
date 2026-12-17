#!/usr/bin/env node
/**
 * Posts test fixtures to a Discord test channel with a bot, so real Discord
 * renders them and they can be captured as reference ("golden") images.
 *
 * Reads BOT_TOKEN and TESTING_CHANNEL from .env.
 *
 * Usage:
 *   node scripts/send-fixtures.mjs [name-filter...]
 *
 * Placeholders in fixtures: {{CHANNEL}} (the test channel id), {{BOT}} (the bot's user id),
 * {{USER}} and {{ROLE}} (TEST_USER and TEST_ROLE from the environment or .env: a user to
 * mention and a coloured, mentionable role that user has).
 * Mentions do not ping unless the fixture sets allowed_mentions itself.
 * Prints a JSON map of fixture name -> message id when done.
 */
import { readdir, readFile } from "node:fs/promises";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
process.loadEnvFile(join(root, ".env"));
const token = process.env.BOT_TOKEN;
const channel = process.env.TESTING_CHANNEL;
if (!token || !channel) throw new Error("BOT_TOKEN and TESTING_CHANNEL must be set in .env");

const API = "https://discord.com/api/v10";
async function api(method, path, body, files) {
  for (;;) {
    const headers = { Authorization: `Bot ${token}`, "User-Agent": "DiscordBot (discord-visualiser-mcp, 0.1)" };
    let payload;
    if (files?.length) {
      payload = new FormData();
      payload.append("payload_json", JSON.stringify(body));
      files.forEach((f, i) => payload.append(`files[${i}]`, new Blob([f.data]), f.name));
    } else if (body) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(API + path, { method, headers, body: payload });
    if (res.status === 429) {
      const { retry_after } = await res.json();
      await new Promise((r) => setTimeout(r, (retry_after ?? 1) * 1000 + 100));
      continue;
    }
    if (res.status === 204) return {};
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(json)}`);
    return json;
  }
}

const filters = process.argv.slice(2);
const dir = join(root, "test", "fixtures");
const files = (await readdir(dir)).filter((f) => f.endsWith(".json") && (!filters.length || filters.some((x) => f.includes(x)))).sort();

const me = await api("GET", "/users/@me");
const sent = {};
for (const file of files) {
  let raw = (await readFile(join(dir, file), "utf8")).replaceAll("{{CHANNEL}}", channel).replaceAll("{{BOT}}", me.id);
  for (const [key, env] of [["{{USER}}", "TEST_USER"], ["{{ROLE}}", "TEST_ROLE"]]) {
    if (!raw.includes(key)) continue;
    if (!process.env[env]) { console.error(`skipped ${file}: set ${env}`); raw = null; break; }
    raw = raw.replaceAll(key, process.env[env]);
  }
  if (raw === null) continue;
  const fixture = JSON.parse(raw);
  if (fixture.interaction) {
    console.error(`skipped ${file}: a slash command reply (run scripts/interactions.mjs and use /${fixture.interaction.name})`);
    continue;
  }
  const { message } = fixture;
  try {
    const files = await Promise.all((fixture.files ?? []).map(async (f) => ({ name: f.name, data: await readFile(join(dir, f.path)) })));
    const msg = await api("POST", `/channels/${channel}/messages`, { allowed_mentions: { parse: [] }, ...message }, files);
    for (const emoji of fixture.reactions ?? []) {
      await api("PUT", `/channels/${channel}/messages/${msg.id}/reactions/${encodeURIComponent(emoji)}/@me`);
    }
    if (fixture.edit) await api("PATCH", `/channels/${channel}/messages/${msg.id}`, fixture.edit);
    sent[basename(file, ".json")] = msg.id;
    console.error(`sent ${file} -> ${msg.id}`);
  } catch (err) {
    console.error(`FAILED ${file}: ${err.message}`);
  }
}
console.log(JSON.stringify({ channel, bot: { id: me.id, username: me.username, global_name: me.global_name, avatar: me.avatar }, sent }, null, 2));
