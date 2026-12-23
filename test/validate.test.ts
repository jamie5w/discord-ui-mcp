import { describe, it, expect } from "vitest";
import { validateMessage } from "../src/validate.js";
import { loadFixture } from "./load-fixture.js";
import type { MessagePayload } from "../src/types.js";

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

describe("validateMessage: overflow menus, collapsibles and thumbnail sizes", () => {
  const item = (label: string, extra: Record<string, unknown> = {}) => ({ type: 26, label, custom_id: label.toLowerCase(), ...extra });
  const menu = (...groups: unknown[]) => ({ type: 25, groups });
  const v2 = (...components: unknown[]) => ({ flags: 32768, components }) as MessagePayload;

  it("accepts the new fixtures (written from Discord's docs)", async () => {
    for (const f of ["27-overflow-menu", "28-collapsible", "29-thumbnail-sizes", "30-collapsible-media"]) {
      const { input } = await loadFixture(f);
      expect(validateMessage(input.message).errors, f).toEqual([]);
    }
  });

  it("checks overflow menus in action rows", () => {
    const ok = menu({ label: "More", components: [item("Kick"), item("Ban", { style: 2 }), { type: 26, label: "Docs", style: 3, url: "https://x.test" }] });
    expect(paths(v2({ type: 1, components: [{ type: 2, style: 1, label: "A", custom_id: "a" }, ok] }))).toEqual([]);
    // Up to 5 buttons and overflow menus combined, never with a select.
    const buttons = Array.from({ length: 5 }, (_, i) => ({ type: 2, style: 2, label: "B", custom_id: `b${i}` }));
    expect(paths(v2({ type: 1, components: [...buttons, menu({ components: [item("X")] })] }))).toContain("components[0].components");
    const select = { type: 3, custom_id: "s", options: [{ label: "a", value: "a" }] };
    expect(paths(v2({ type: 1, components: [select, menu({ components: [item("X")] })] }))).toContain("components[0].components");
    // Needs the V2 flag.
    expect(paths({ components: [{ type: 1, components: [menu({ components: [item("X")] })] }] })).toContain("components[0].components[0]");
  });

  it("checks overflow menu groups and menu action items", () => {
    const at = (m: unknown) => paths(v2({ type: 1, components: [m] }));
    const p = "components[0].components[0]";
    expect(at(menu())).toContain(`${p}.groups`);
    expect(at(menu({ components: Array.from({ length: 5 }, (_, i) => item(`A${i}`)) }, { components: Array.from({ length: 4 }, (_, i) => item(`B${i}`)) }))).toContain(`${p}.groups`);
    expect(at(menu({ label: "x".repeat(81), components: [item("X")] }))).toContain(`${p}.groups[0].label`);
    expect(at(menu({ components: [] }))).toContain(`${p}.groups[0].components`);
    expect(at(menu({ components: [{ type: 2, style: 1, label: "B", custom_id: "b" }] }))).toContain(`${p}.groups[0].components[0]`);
    expect(at(menu({ components: [{ type: 26, label: "Link", style: 3 }] }))).toContain(`${p}.groups[0].components[0].url`);
    expect(at(menu({ components: [{ type: 26, label: "Link", style: 3, url: "https://x.test", custom_id: "l" }] }))).toContain(`${p}.groups[0].components[0].custom_id`);
    expect(at(menu({ components: [{ type: 26, label: "No id" }] }))).toContain(`${p}.groups[0].components[0].custom_id`);
    expect(at(menu({ components: [item("x".repeat(81))] }))).toContain(`${p}.groups[0].components[0].label`);
    expect(at(menu({ components: [item("X", { style: 4 })] }))).toContain(`${p}.groups[0].components[0].style`);
    // Menu action items count toward the 40 components and their custom_ids must be unique.
    const res = validateMessage(v2({ type: 1, components: [{ type: 2, style: 1, label: "Kick", custom_id: "kick" }, menu({ components: [item("Kick")] })] }));
    expect(res.errors.some((e) => /unique/.test(e.message))).toBe(true);
  });

  it("accepts null where Discord's API does", () => {
    const text = [{ type: 10, content: "x" }];
    expect(paths(v2({ type: 1, components: [menu({ label: null, components: [item("X", { description: null })] })] }))).toEqual([]);
    expect(paths(v2({ type: 24, items: [{ label: "A", description: null, components: text }] }))).toEqual([]);
    expect(paths(v2({ type: 9, components: text, accessory: { type: 11, size: null, media: { url: "https://x.test/a.png" } } }))).toEqual([]);
  });

  it("finds duplicate component ids inside menus and collapsibles", () => {
    const dup = (m: MessagePayload) => validateMessage(m).errors.some((e) => /Component id 7 is used 2 times/.test(e.message));
    expect(dup(v2({ type: 10, id: 7, content: "x" }, { type: 1, components: [menu({ components: [item("X", { id: 7 })] })] }))).toBe(true);
    expect(dup(v2({ type: 10, id: 7, content: "x" }, { type: 24, items: [{ label: "A", components: [{ type: 10, id: 7, content: "y" }] }] }))).toBe(true);
  });

  it("warns that overflow menus can't be disabled (Discord drops the field)", () => {
    const res = validateMessage(v2({ type: 1, components: [{ ...menu({ components: [item("X")] }), disabled: true }] }));
    expect(res.errors).toEqual([]);
    expect(res.warnings.map((w) => w.path)).toContain("components[0].components[0].disabled");
  });

  it("warns that open is display only", () => {
    const res = validateMessage(v2({ type: 1, components: [{ ...menu({ components: [item("X")] }), open: true }] }));
    expect(res.errors).toEqual([]);
    expect(res.warnings.map((w) => w.path)).toContain("components[0].components[0].open");
  });

  it("accepts overflow menus as section accessories", () => {
    const section = (accessory: unknown) => v2({ type: 9, components: [{ type: 10, content: "a" }], accessory });
    expect(paths(section(menu({ components: [item("X")] })))).toEqual([]);
    expect(paths(section({ type: 3, custom_id: "s", options: [{ label: "a", value: "a" }] }))).toContain("components[0].accessory");
  });

  it("checks collapsibles", () => {
    const text = { type: 10, content: "a" };
    expect(paths(v2({ type: 24, items: [{ label: "A", components: [text] }] }))).toEqual([]);
    expect(paths(v2({ type: 17, components: [{ type: 24, items: [{ label: "A", components: [text] }] }] }))).toEqual([]);
    expect(paths(v2({ type: 24, items: [] }))).toContain("components[0].items");
    expect(paths(v2({ type: 24, items: Array.from({ length: 11 }, () => ({ label: "A", components: [text] })) }))).toContain("components[0].items");
    expect(paths(v2({ type: 24, items: [{ label: "", components: [text] }] }))).toContain("components[0].items[0].label");
    expect(paths(v2({ type: 24, items: [{ label: "A", description: "x".repeat(101), components: [text] }] }))).toContain("components[0].items[0].description");
    expect(paths(v2({ type: 24, items: [{ label: "A", components: [] }] }))).toContain("components[0].items[0].components");
    // No collapsibles or containers inside collapsibles.
    const nested = v2({ type: 24, items: [{ label: "A", components: [{ type: 24, items: [{ label: "B", components: [text] }] }] }] });
    expect(paths(nested)).toContain("components[0].items[0].components[0]");
    expect(paths(v2({ type: 24, items: [{ label: "A", components: [{ type: 17, components: [text] }] }] }))).toContain("components[0].items[0].components[0]");
    // The collapsible and its items' components count toward the 40; the items don't.
    const items = Array.from({ length: 10 }, () => ({ label: "A", components: [text, text, text] }));
    expect(paths(v2({ type: 24, items }, ...Array.from({ length: 9 }, () => text)))).toEqual([]);
    expect(paths(v2({ type: 24, items }, ...Array.from({ length: 10 }, () => text)))).toContain("components");
  });

  it("checks thumbnail sizes", () => {
    const section = (size: number) => v2({ type: 9, components: [{ type: 10, content: "a" }], accessory: { type: 11, size, media: { url: "https://x.test/a.png" } } });
    for (const size of [0, 1, 2, 3, 4]) expect(paths(section(size))).toEqual([]);
    expect(paths(section(5))).toContain("components[0].accessory.size");
  });
});
