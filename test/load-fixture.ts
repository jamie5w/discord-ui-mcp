/**
 * Loads a test fixture (test/fixtures/*.json) as renderer input, the way it looks in the
 * Discord test channel: posted by the bot, with uploads, reactions and edits applied.
 *
 * Fixture fields besides `message`:
 *   files        uploads: [{ name, path }] relative to test/fixtures
 *   reactions    emoji the bot reacts with
 *   edit         a PATCH applied after sending (shows "(edited)")
 *   mentioned    the message mentions the viewer (Discord highlights it)
 *   interaction  { name, user } of the slash command it answers; such fixtures are sent as
 *                command replies by scripts/interactions.mjs, not by send-fixtures.mjs
 */
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { MentionContext, ModalPayload, RenderMessageInput } from "../src/types.js";
import type { ModalOptions } from "../src/render/modal.js";

export const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

/** Stand-in IDs for the placeholders; names and colours match the test server. */
export const IDS = { CHANNEL: "1", BOT: "2", USER: "3", ROLE: "4" };
const BASE_CONTEXT: MentionContext = {
  channels: { [IDS.CHANNEL]: { name: "general" } },
  users: { [IDS.BOT]: { name: "Testing Application" }, [IDS.USER]: { name: "elyxirbot" } },
  roles: { [IDS.ROLE]: { name: "Test Role", color: 0xe91e63 } },
};

export function fillPlaceholders(raw: string, ids: Record<keyof typeof IDS, string> = IDS): string {
  return raw.replace(/\{\{(CHANNEL|BOT|USER|ROLE)\}\}/g, (_, k: keyof typeof IDS) => ids[k]);
}

export async function loadFixture(name: string): Promise<{ input: RenderMessageInput; context: MentionContext }> {
  const file = name.endsWith(".json") ? name : `${name}.json`;
  const fixture = JSON.parse(fillPlaceholders(await readFile(join(FIXTURE_DIR, file), "utf8")));
  const message = { ...fixture.message, ...(fixture.edit ?? {}) };
  delete message.allowed_mentions;
  if (fixture.reactions) message.reactions = fixture.reactions.map((n: string) => ({ emoji: { name: n }, count: 1 }));
  const attachments: Record<string, string> = {};
  for (const f of fixture.files ?? []) {
    const data = await readFile(join(FIXTURE_DIR, f.path));
    const type = f.name.endsWith(".png") ? "image/png" : f.name.endsWith(".txt") ? "text/plain" : "application/octet-stream";
    attachments[f.name] = `data:${type};base64,${data.toString("base64")}`;
    const att = message.attachments?.find((a: { filename: string }) => a.filename === f.name);
    if (att) att.size = data.length;
  }
  return {
    input: {
      message,
      author: { name: "Testing Application", id: IDS.BOT, bot: true },
      timestamp: "2026-12-17T00:03:00Z",
      edited: !!fixture.edit,
      mentioned: fixture.mentioned,
      interaction: fixture.interaction,
    },
    context: { ...BASE_CONTEXT, attachments },
  };
}

/**
 * Loads a modal fixture (test/fixtures/modals/*.json): { command, modal }. The bot's slash
 * command /<command> opens the modal in the test server (scripts/interactions.mjs).
 */
export async function loadModalFixture(name: string): Promise<{ modal: ModalPayload; options: ModalOptions; context: MentionContext }> {
  const file = name.endsWith(".json") ? name : `${name}.json`;
  const fixture = JSON.parse(fillPlaceholders(await readFile(join(FIXTURE_DIR, "modals", file), "utf8")));
  return {
    modal: fixture.modal,
    options: { application: { name: "Testing Application", id: IDS.BOT } },
    context: BASE_CONTEXT,
  };
}
