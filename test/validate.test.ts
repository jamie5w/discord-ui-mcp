import { describe, it, expect } from "vitest";
import { validateMessage } from "../src/validate.js";

const paths = (m: object) => validateMessage(m).errors.map((e) => e.path);

describe("validateMessage", () => {
  it("accepts a normal message", () => {
    expect(validateMessage({ content: "hi" }).valid).toBe(true);
  });

  it("rejects content over 2000 characters", () => {
    expect(paths({ content: "x".repeat(2001) })).toContain("content");
  });

  it("rejects content and embeds on Components V2 messages", () => {
    const p = paths({ flags: 32768, content: "x", embeds: [{ title: "t" }], components: [{ type: 10, content: "a" }] });
    expect(p).toContain("content");
    expect(p).toContain("embeds");
  });

  it("requires the V2 flag for V2 components", () => {
    expect(validateMessage({ components: [{ type: 10, content: "a" }] }).errors[0].message).toMatch(/IS_COMPONENTS_V2/);
  });

  it("checks button rules", () => {
    const p = paths({ components: [{ type: 1, components: [{ type: 2, style: 5, label: "x", custom_id: "a" }, { type: 2, style: 1, label: "y" }] }] });
    expect(p).toContain("components[0].components[0].url");
    expect(p).toContain("components[0].components[0].custom_id");
    expect(p).toContain("components[0].components[1].custom_id");
  });

  it("limits buttons per row and rows per message", () => {
    const btn = (i: number) => ({ type: 2, style: 1, label: "b", custom_id: `b${i}` });
    expect(paths({ components: [{ type: 1, components: [0, 1, 2, 3, 4, 5].map(btn) }] })).toContain("components[0].components");
    const row = (i: number) => ({ type: 1, components: [btn(i)] });
    expect(paths({ components: [0, 1, 2, 3, 4, 5].map(row) })).toContain("components");
  });

  it("checks embed limits", () => {
    expect(paths({ embeds: [{ title: "x".repeat(257) }] })).toContain("embeds[0].title");
    expect(paths({ embeds: [{ fields: Array.from({ length: 26 }, () => ({ name: "a", value: "b" })) }] })).toContain("embeds[0].fields");
    expect(paths({ embeds: [{ description: "x".repeat(4000) }, { description: "x".repeat(2001) }] })).toContain("embeds");
  });

  it("checks sections, galleries and the 40 component limit", () => {
    expect(paths({ flags: 32768, components: [{ type: 9, components: [{ type: 10, content: "a" }] }] })).toContain("components[0].accessory");
    expect(paths({ flags: 32768, components: [{ type: 12, items: [] }] })).toContain("components[0].items");
    const many = Array.from({ length: 41 }, () => ({ type: 10, content: "a" }));
    expect(paths({ flags: 32768, components: many })).toContain("components");
  });

  it("rejects duplicate custom_ids", () => {
    const b = { type: 2, style: 1, label: "b", custom_id: "same" };
    expect(validateMessage({ components: [{ type: 1, components: [b, b] }] }).errors.some((e) => /unique/.test(e.message))).toBe(true);
  });

  it("requires component ids to be unique, ignoring 0", () => {
    const text = (id: number) => ({ type: 10, id, content: "a" });
    const dup = validateMessage({ flags: 32768, components: [{ type: 17, components: [text(1), text(1)] }] }).errors;
    expect(dup.some((e) => /Component id 1 is used 2 times/.test(e.message))).toBe(true);
    const zero = validateMessage({ flags: 32768, components: [text(0), text(0), text(2)] }).errors;
    expect(zero.some((e) => /Component id/.test(e.message))).toBe(false);
  });
});
