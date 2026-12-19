import { describe, it, expect } from "vitest";
import { findNumericIds, numericIdMessage } from "../src/ids.js";

const paths = (v: unknown) => findNumericIds(v).map((f) => f.path.join("."));

describe("findNumericIds", () => {
  it("accepts IDs given as strings", () => {
    expect(
      paths({
        components: [{ type: 1, components: [{ type: 2, style: 1, custom_id: "a", emoji: { name: "HB_games", id: "1571634408115675288" } }] }],
        allowed_mentions: { users: ["123"], roles: ["456"] },
      }),
    ).toEqual([]);
  });

  it("rejects emoji IDs given as numbers", () => {
    // JSON.parse has already rounded this to 1571634408115675400.
    const msg = JSON.parse('{"components":[{"type":1,"components":[{"type":2,"style":1,"custom_id":"a","emoji":{"name":"HB_games","id":1571634408115675288}}]}]}');
    expect(paths(msg)).toEqual(["components.0.components.0.emoji.id"]);
  });

  it("rejects small numeric IDs too", () => {
    expect(paths({ components: [{ type: 3, options: [{ label: "x", value: "x", emoji: { id: 5 } }] }] })).toEqual([
      "components.0.options.0.emoji.id",
    ]);
  });

  it("rejects default values, *_id fields and ID lists", () => {
    expect(
      paths({
        components: [{ type: 5, default_values: [{ id: 1, type: "user" }] }, { type: 2, style: 6, sku_id: 2 }],
        message_reference: { message_id: 3 },
        allowed_mentions: { users: [4], roles: ["5", 6] },
      }),
    ).toEqual([
      "components.0.default_values.0.id",
      "components.1.sku_id",
      "message_reference.message_id",
      "allowed_mentions.users.0",
      "allowed_mentions.roles.1",
    ]);
  });

  it("allows component ids and attachment indexes", () => {
    expect(paths({ components: [{ type: 10, id: 7, content: "a" }], attachments: [{ id: 0, filename: "a.png" }] })).toEqual([]);
  });

  it("says when the number was rounded", () => {
    expect(numericIdMessage(JSON.parse("1571634408115675288"))).toMatch(/rounded to 1571634408115675400/);
    expect(numericIdMessage(5)).not.toMatch(/rounded/);
  });
});
