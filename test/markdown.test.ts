import { describe, it, expect } from "vitest";
import { parseMarkdown, isEmojiOnly } from "../src/render/markdown.js";

const types = (src: string, opts = {}) => parseMarkdown(src, opts).map((n) => n.type);

describe("markdown parser", () => {
  it("parses headings and subtext only at line start", () => {
    expect(types("# Title\ntext")).toEqual(["heading", "text"]);
    expect(types("a # not heading")).toEqual(["text"]);
    expect(types("-# small")).toEqual(["subtext"]);
    expect(types("#no space")).toEqual(["text"]);
  });

  it("does not parse block syntax when blocks are disabled (titles, field names)", () => {
    expect(types("# Title", { blocks: false })).toEqual(["text"]);
  });

  it("nests strong inside em for ***", () => {
    const [n] = parseMarkdown("***x***");
    expect(n.type).toBe("em");
    expect((n as { children: { type: string }[] }).children[0].type).toBe("strong");
  });

  it("merges mixed bullets into one list, like Discord", () => {
    const nodes = parseMarkdown("- a\n- b\n  - nested\n1. c");
    expect(nodes).toHaveLength(1);
    const list = nodes[0] as { type: string; ordered: boolean; items: unknown[] };
    expect(list.type).toBe("list");
    expect(list.ordered).toBe(false);
    expect(list.items).toHaveLength(3);
  });

  it("starts ordered lists at the first number", () => {
    const [list] = parseMarkdown("3. three\n4. four") as { type: string; ordered: boolean; start: number }[];
    expect(list).toMatchObject({ type: "list", ordered: true, start: 3 });
  });

  it("parses quotes, including >>> for the rest of the message", () => {
    expect(types("> a\n> b\nafter")).toEqual(["blockQuote", "text"]);
    expect(types(">>> a\nb\nc")).toEqual(["blockQuote"]);
    expect(types(">no space")).toEqual(["text"]);
  });

  it("parses code blocks with a language", () => {
    const [n] = parseMarkdown("```js\nconst a = 1;\n```") as { type: string; lang?: string; content: string }[];
    expect(n).toMatchObject({ type: "codeBlock", lang: "js", content: "const a = 1;" });
  });

  it("parses mentions, timestamps, commands and custom emoji", () => {
    expect(types("<@1> <@!2> <@&3> <#4> <t:0:R> </ping:5> <:smile:123456789012345678> @everyone")).toEqual([
      "mention", "text", "mention", "text", "mention", "text", "mention", "text", "timestamp", "text", "command", "text", "customEmoji", "text", "mention",
    ]);
  });

  it("only parses masked links with http(s) targets, and not when disabled", () => {
    expect(types("[a](https://x.com)")).toEqual(["link"]);
    expect(types("[a](javascript:alert(1))")[0]).not.toBe("link");
    expect(types("[a](https://x.com)", { maskedLinks: false })).not.toContain("link");
  });

  it("autolinks bare URLs", () => {
    expect(types("see https://example.com/path.")).toEqual(["text", "url", "text"]);
  });

  it("detects emoji-only content for jumbo emoji", () => {
    expect(isEmojiOnly(parseMarkdown("🎉 😀"))).toBe(true);
    expect(isEmojiOnly(parseMarkdown("<:ab:123456789012345678>"))).toBe(true);
    expect(isEmojiOnly(parseMarkdown("hi 🎉"))).toBe(false);
  });

  it("respects escapes", () => {
    expect(types("\\*not em\\*")).toEqual(["text"]);
  });
});
