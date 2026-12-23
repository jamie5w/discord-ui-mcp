import { describe, it, expect } from "vitest";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { validateModal } from "../src/validate.js";
import { FIXTURE_DIR, loadModalFixture } from "./load-fixture.js";
import type { Component, ModalPayload } from "../src/types.js";

const modal = (...components: Component[]): ModalPayload => ({ custom_id: "m", title: "Title", components });
const label = (component: Component, extra: Partial<Component> = {}): Component => ({ type: 18, label: "Label", component, ...extra });
const errorPaths = (m: ModalPayload) => validateModal(m).errors.map((e) => e.path);

describe("validateModal", () => {
  it("accepts every modal fixture (Discord accepted them all)", async () => {
    for (const f of (await readdir(join(FIXTURE_DIR, "modals"))).filter((f) => f.endsWith(".json"))) {
      const { modal } = await loadModalFixture(f);
      expect(validateModal(modal).errors, f).toEqual([]);
    }
  });

  it("warns about text inputs in action rows", async () => {
    const { modal } = await loadModalFixture("04-variants");
    expect(validateModal(modal).warnings.map((w) => w.path)).toContain("components[0]");
  });

  it("checks the title, the number of components and top-level types", () => {
    expect(errorPaths({ ...modal({ type: 10, content: "x" }), title: "x".repeat(46) })).toContain("title");
    expect(errorPaths(modal())).toContain("components");
    expect(errorPaths(modal(...Array.from({ length: 6 }, () => ({ type: 10, content: "x" }))))).toContain("components");
    expect(errorPaths(modal({ type: 2, style: 1, label: "Hi", custom_id: "b" }))).toContain("components[0]");
  });

  it("checks Labels and their children", () => {
    expect(errorPaths(modal(label({ type: 4, custom_id: "t", style: 1 }, { label: "x".repeat(46) })))).toContain("components[0].label");
    expect(errorPaths(modal(label({ type: 4, custom_id: "t", style: 1 }, { description: "x".repeat(101) })))).toContain("components[0].description");
    expect(errorPaths(modal(label({ type: 2, style: 1, label: "Hi", custom_id: "b" })))).toContain("components[0].component");
    expect(errorPaths(modal(label({ type: 3, custom_id: "s", disabled: true, options: [{ label: "a", value: "a" }] })))).toContain("components[0].component.disabled");
  });

  it("checks text input limits", () => {
    const p = "components[0].component";
    expect(errorPaths(modal(label({ type: 4, custom_id: "t", style: 3 })))).toContain(`${p}.style`);
    expect(errorPaths(modal(label({ type: 4, custom_id: "t", style: 1, max_length: 4001 })))).toContain(`${p}.max_length`);
    expect(errorPaths(modal(label({ type: 4, custom_id: "t", style: 1, placeholder: "x".repeat(101) })))).toContain(`${p}.placeholder`);
    expect(errorPaths(modal(label({ type: 4, custom_id: "t", style: 1, max_length: 5, value: "too long" })))).toContain(`${p}.value`);
  });

  it("checks radio groups, checkbox groups, checkboxes and file uploads", () => {
    const p = "components[0].component";
    expect(errorPaths(modal(label({ type: 21, custom_id: "r", options: [{ label: "a", value: "a" }] })))).toContain(`${p}.options`);
    const twoDefaults = [{ label: "a", value: "a", default: true }, { label: "b", value: "b", default: true }];
    expect(errorPaths(modal(label({ type: 21, custom_id: "r", options: twoDefaults })))).toContain(`${p}.options`);
    expect(errorPaths(modal(label({ type: 22, custom_id: "c", min_values: 0, options: [{ label: "a", value: "a" }] })))).toContain(`${p}.min_values`);
    expect(validateModal(modal(label({ type: 22, custom_id: "c", required: false, min_values: 0, options: [{ label: "a", value: "a" }] }))).valid).toBe(true);
    expect(validateModal(modal(label({ type: 23, custom_id: "x", required: true }))).warnings.map((w) => w.path)).toContain(`${p}.required`);
    expect(errorPaths(modal(label({ type: 19, custom_id: "f", max_values: 11 })))).toContain(`${p}.max_values`);
  });

  it("rejects duplicate custom_ids", () => {
    const t = { type: 4, custom_id: "same", style: 1 };
    expect(errorPaths(modal(label(t), label(t)))).toContain("components");
  });

  it("rejects duplicate component ids", () => {
    const t = (custom_id: string) => ({ type: 4, custom_id, style: 1 });
    const messages = validateModal(modal(label(t("a"), { id: 5 }), label(t("b"), { id: 5 }))).errors.map((e) => e.message);
    expect(messages.some((m) => /Component id 5 is used 2 times/.test(m))).toBe(true);
  });
});

describe("validateModal: color pickers", () => {
  it("accepts color pickers in Labels", () => {
    expect(errorPaths(modal(label({ type: 28, custom_id: "c" })))).toEqual([]);
    expect(errorPaths(modal(label({ type: 28, custom_id: "c", required: false, default: 0xffffff })))).toEqual([]);
  });

  it("checks the custom_id and the default colour", () => {
    const p = "components[0].component";
    expect(errorPaths(modal(label({ type: 28 })))).toContain(`${p}.custom_id`);
    expect(errorPaths(modal(label({ type: 28, custom_id: "c", default: 0x1000000 })))).toContain(`${p}.default`);
    expect(errorPaths(modal(label({ type: 28, custom_id: "c", default: -1 })))).toContain(`${p}.default`);
    expect(errorPaths(modal(label({ type: 28, custom_id: "c", default: 1.5 })))).toContain(`${p}.default`);
  });

  it("only allows color pickers inside a Label", () => {
    expect(errorPaths(modal({ type: 28, custom_id: "c" }))).toContain("components[0]");
  });
});
