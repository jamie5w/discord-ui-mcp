/*
 * Measurement helpers for the Discord web client. Paste this whole file into the Discord tab's
 * page (Claude in Chrome: javascript_tool), then call the functions on window.__dv.
 * See CLAUDE.md, "Recalibrating against Discord".
 *
 * Results that are long are written to a hidden <article id="__dv_overlay"> with __dv.show();
 * read them with get_page_text. (The JavaScript tool truncates results at about 1000 characters
 * and blocks results that look like cookies or query strings.)
 *
 *   __dv.ids = { "01-markdown": "<message id>", ... }   // from send-fixtures / interactions output
 *   __dv.show(__dv.dump(__dv.msg("01-markdown")))      // structure, styles and rects of a message
 *   await __dv.measureBaseThemes()                      // TABLE rows for src/themes.ts
 *   await __dv.measurePresets()                         // PRESETS entries (theme preview panel open)
 *   await __dv.measureModalThemes()                     // modal TABLE rows (/vis-modal-choices open)
 *   await __dv.capturePresetStyles()                    // then measureModalPresets(): PRESET_MODAL_TOKENS
 *   __dv.cleanup()                                      // remove everything this file added
 */
(() => {
  const dv = (window.__dv = window.__dv || {});
  const channelId = location.pathname.split("/")[3];

  /** Fixture name -> Discord message id. Fill in before measuring. */
  dv.ids = dv.ids || {};

  /** The message <li> for a fixture name (or a raw message id). */
  dv.msg = (nameOrId) => document.getElementById(`chat-messages-${channelId}-${dv.ids[nameOrId] ?? nameOrId}`);

  /** Any CSS colour Chrome reports (rgb(), rgba(), oklab()) as #rrggbb or #rrggbbaa. */
  dv.hex = (c) => {
    const h2 = (x) =>
      Math.max(0, Math.min(255, Math.round(x)))
        .toString(16)
        .padStart(2, "0");
    const al = (a) => (a === undefined || a >= 0.999 ? "" : h2(a * 255));
    let m;
    if ((m = c.match(/^oklab\(([-\d.e]+) ([-\d.e]+) ([-\d.e]+)(?: \/ ([\d.e]+))?\)/))) {
      const [L, A, B] = [+m[1], +m[2], +m[3]];
      const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
      const mm = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
      const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
      const lin = [
        4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
      ];
      const g = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055) * 255;
      return "#" + lin.map((x) => h2(g(Math.max(0, x)))).join("") + al(m[4] === undefined ? undefined : +m[4]);
    }
    if ((m = c.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/))) {
      return "#" + [m[1], m[2], m[3]].map((x) => h2(+x)).join("") + al(m[4] === undefined ? undefined : +m[4]);
    }
    return "?" + c;
  };

  /** Writes text where get_page_text can read it. */
  dv.show = (text) => {
    let a = document.getElementById("__dv_overlay");
    if (!a) {
      a = document.createElement("article");
      a.id = "__dv_overlay";
      a.style.cssText = "position:fixed;left:-99999px;top:0;width:10px;height:10px;overflow:hidden";
      a.appendChild(document.createElement("pre"));
      document.body.appendChild(a);
    }
    a.firstChild.textContent = "@@DV_BEGIN@@\n" + text + "\n@@DV_END@@";
    return "shown " + text.length + " chars; read with get_page_text";
  };

  /**
   * One line per element under root: tag, class names (hash suffix removed), rect relative to
   * root, colours, borders, radius, font, padding/margin, ::before/::after and own text.
   * Depth is shown with "·" (get_page_text strips indentation).
   */
  dv.dump = (root, opts = {}) => {
    const base = root.getBoundingClientRect();
    const r1 = (n) => Math.round(n * 10) / 10;
    const lines = [];
    const walk = (el, d) => {
      if (opts.skip && el.matches(opts.skip)) return;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const cls = [...el.classList]
        .map((c) => c.replace(/_[A-Za-z0-9-]{5,}$/, ""))
        .slice(0, 4)
        .join(".");
      const f = [`${r1(r.x - base.x)},${r1(r.y - base.y)} ${r1(r.width)}x${r1(r.height)}`, "c" + dv.hex(cs.color)];
      if (cs.backgroundColor !== "rgba(0, 0, 0, 0)") f.push("bg" + dv.hex(cs.backgroundColor));
      if (cs.backgroundImage !== "none") f.push("bgi:" + cs.backgroundImage.slice(0, 120));
      for (const s of ["Top", "Right", "Bottom", "Left"]) {
        const w = cs["border" + s + "Width"];
        if (w !== "0px") f.push("b" + s[0] + w + dv.hex(cs["border" + s + "Color"]));
      }
      if (cs.borderRadius !== "0px") f.push("rad" + cs.borderRadius);
      f.push("fs" + cs.fontSize + "/" + cs.fontWeight + " lh" + cs.lineHeight);
      if (cs.padding !== "0px") f.push("pad" + cs.padding);
      if (cs.margin !== "0px") f.push("mar" + cs.margin);
      if (cs.boxShadow !== "none") f.push("sh:" + cs.boxShadow.slice(0, 80));
      for (const p of ["::before", "::after"]) {
        const ps = getComputedStyle(el, p);
        if (ps.content !== "none" && ps.content !== "normal") {
          f.push(
            `${p}[${ps.width}x${ps.height} bg${dv.hex(ps.backgroundColor)} ${ps.position} ${ps.left},${ps.top} bl${ps.borderLeftWidth}${dv.hex(ps.borderLeftColor)} rad${ps.borderRadius}]`,
          );
        }
      }
      const txt = [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .join("")
        .slice(0, 30);
      lines.push("·".repeat(d) + el.tagName.toLowerCase() + (cls ? "." + cls : "") + " " + f.join(" ") + (txt ? ` "${txt}"` : ""));
      if (el.tagName === "svg" && !opts.svg) return;
      for (const c of el.children) walk(c, d + 1);
    };
    walk(root, 0);
    return lines.join("\n");
  };

  /** [token, element, CSS property, pseudo-element] for every theme token, read from the fixtures. */
  dv.tokenProbes = () => {
    const M = dv.msg;
    const q = (name, sel) => M(name)?.querySelector(sel) ?? null;
    const btns = M("06-buttons")?.querySelectorAll("button") ?? [];
    const select = q("07-selects", '[class*="wrapper"][class*="select"]');
    const container = q("08-v2-showcase", '[class*="isComponentsV2"] > [class*="container"]');
    const cmd = q("17-interaction-public", '[class*="executedCommand"] [class*="CommandName"]');
    return [
      ["bg-chat", document.querySelector('main[class*="chatContent"]'), "background-color"],
      ["text-default", q("01-markdown", '[class*="messageContent"]'), "color"],
      ["text-strong", q("01-markdown", '[class*="username"]'), "color"],
      ["text-muted", q("01-markdown", "blockquote"), "color"],
      ["text-subtext", q("01-markdown", '[class*="messageContent"] small'), "color"],
      ["header-secondary", q("01-markdown", 'h3[class*="header"]'), "color"],
      ["timestamp", q("01-markdown", '[class*="timestampInline"]'), "color"],
      ["text-link", q("01-markdown", 'a[class*="anchor"]'), "color"],
      ["mention-bg", q("01-markdown", '[class*="mention"]'), "background-color"],
      ["mention-fg", q("01-markdown", '[class*="mention"]'), "color"],
      ["ts-bg", q("01-markdown", '[class*="messageContent"] > span[class*="timestamp"]'), "background-color"],
      ["code-bg", q("01-markdown", 'code[class*="inline"]'), "background-color"],
      ["code-border", q("01-markdown", 'code[class*="inline"]'), "border-top-color"],
      ["codeblock-fg", q("01-markdown", "pre code"), "color"],
      ["hl-keyword", q("01-markdown", "a-k"), "color"],
      ["hl-operator", q("01-markdown", "a-o"), "color"],
      ["hl-number", q("01-markdown", "a-n"), "color"],
      ["hl-function", q("01-markdown", "a-f"), "color"],
      ["hl-string", q("01-markdown", "a-s"), "color"],
      ["hl-comment", q("01-markdown", "a-c"), "color"],
      ["spoiler-bg", q("01-markdown", '[class*="obscured"]'), "background-color"],
      // Click one spoiler in 24-spoiler-attachments first: only a revealed one has this colour.
      ["spoiler-revealed-bg", q("24-spoiler-attachments", '[class*="spoilerContainer"]:not([class*="hidden"])'), "background-color"],
      ["spoiler-warning-bg", q("24-spoiler-attachments", '[class*="spoilerWarning"]'), "background-color"],
      ["spoiler-warning-fg", q("24-spoiler-attachments", '[class*="spoilerWarning"]'), "color"],
      ["quote-bar", q("01-markdown", '[class*="blockquoteDivider"]'), "background-color"],
      ["bot-tag-bg", q("01-markdown", '[class*="botTag"]'), "background-color"],
      ["bot-tag-fg", q("01-markdown", '[class*="botTag"]'), "color"],
      ["embed-bg", q("03-embed-full", "article"), "background-color"],
      ["embed-border", q("03-embed-full", "article"), "border-top-color"],
      ["embed-default-accent", q("04-embed-simple", "article"), "border-left-color"],
      ["btn-primary-bg", btns[0], "background-color"],
      ["btn-primary-border", btns[0], "border-top-color"],
      ["btn-primary-fg", btns[0], "color"],
      ["btn-secondary-bg", btns[1], "background-color"],
      ["btn-secondary-border", btns[1], "border-top-color"],
      ["btn-secondary-fg", btns[1], "color"],
      ["btn-success-bg", btns[2], "background-color"],
      ["btn-success-border", btns[2], "border-top-color"],
      ["btn-success-fg", btns[2], "color"],
      ["btn-danger-bg", btns[3], "background-color"],
      ["btn-danger-border", btns[3], "border-top-color"],
      ["btn-danger-fg", btns[3], "color"],
      ["select-bg", select, "background-color"],
      ["select-border", select, "border-top-color"],
      ["select-fg", select, "color"],
      ["select-placeholder", q("07-selects", 'span[class*="placeholder"]'), "color"],
      ["input-placeholder", q("07-selects", "input"), "color", "::placeholder"],
      ["select-chip-bg", q("21-selects-no-placeholder", '[class*="optionTag"]'), "background-color"],
      ["container-bg", container, "background-color"],
      ["container-border", container, "border-top-color"],
      // Open an overflow menu in 27-overflow-menu first.
      ["menu-bg", document.querySelector('[role="menu"]'), "background-color"],
      ["menu-border", document.querySelector('[role="menu"]'), "border-top-color"],
      ["divider", q("08-v2-showcase", '[class*="divider"]'), "border-bottom-color"],
      ["img-placeholder", document.querySelector('img[class*="imagePlaceholder"]'), "background-color"],
      ["mentioned-bg", M("14-role-mention")?.firstElementChild ?? null, "background-color"],
      ["mentioned-bar", M("14-role-mention")?.firstElementChild ?? null, "background-color", "::before"],
      ["ephemeral-bg", M("18-ephemeral")?.firstElementChild ?? null, "background-color"],
      ["ephemeral-bar", M("18-ephemeral")?.firstElementChild ?? null, "background-color", "::before"],
      ["command-bg", cmd, "background-color"],
      ["command-fg", cmd, "color"],
    ];
  };

  const read = (probes) =>
    Object.fromEntries(probes.map(([t, el, prop, ps]) => [t, el ? dv.hex(getComputedStyle(el, ps || null).getPropertyValue(prop)) : "MISSING"]));
  const frame = () => new Promise((r) => setTimeout(r, 250));

  /**
   * Turns CSS transitions off while measuring. Many of Discord's colours (buttons, mentions,
   * spoilers) animate for a moment after a theme change; reading them too soon gives a colour
   * between two themes. Returns a function that turns them back on.
   */
  const freeze = () => {
    const s = document.createElement("style");
    s.id = "__dv_freeze";
    s.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
    document.head.appendChild(s);
    return () => s.remove();
  };

  /**
   * Switches the page between Discord's four base themes by swapping theme classes locally
   * (the account setting is not touched), reads every token, restores the page and shows the
   * result as TABLE rows for src/themes.ts.
   */
  dv.measureBaseThemes = async () => {
    // A colour theme (or a theme preview, which can linger after "Exit Preview") tints every
    // colour. Reload the page to get rid of a lingering preview.
    if (document.documentElement.classList.contains("custom-theme-background")) {
      return "A colour theme is applied to the page, so these would not be base theme colours. Reload the page and run this again.";
    }
    const themes = { dark: ["theme-dark"], ash: ["theme-dark", "theme-darker"], onyx: ["theme-dark", "theme-midnight"], light: ["theme-light"] };
    const els = [...document.querySelectorAll('[class*="theme-"]')];
    const orig = els.map((e) => e.className);
    const res = {};
    const unfreeze = freeze();
    try {
      for (const cls of Object.values(themes)) {
        els.forEach((e) => {
          [...e.classList].filter((c) => /^theme-/.test(c)).forEach((c) => e.classList.remove(c));
          cls.forEach((c) => e.classList.add(c));
        });
        await frame();
        for (const [t, v] of Object.entries(read(dv.tokenProbes()))) (res[t] ||= []).push(v);
      }
    } finally {
      els.forEach((e, i) => (e.className = orig[i]));
      unfreeze();
    }
    return dv.show(
      Object.entries(res)
        .map(([t, v]) => `  "${t}": [${v.map((x) => `"${x}"`).join(", ")}],`)
        .join("\n"),
    );
  };

  /**
   * With Discord's "Preview Theme" panel open (User Settings > Appearance > Preview Theme), clicks
   * each colour theme, reads its gradient, overlay and every token, and shows PRESETS entries for
   * src/theme-presets.ts. Close the preview afterwards with its Exit Preview button.
   */
  dv.measurePresets = async () => {
    const names = [...document.querySelectorAll("[role=radio]")].map((r) => r.getAttribute("aria-label")).filter((n) => n && n !== "Custom Theme");
    const out = [];
    const unfreeze = freeze();
    try {
      for (const label of names) {
        document.querySelector(`[role=radio][aria-label="${label}"]`).click();
        await new Promise((r) => setTimeout(r, 700));
        const style = [...document.querySelectorAll("style")].find((s) => /custom-theme-background/.test(s.textContent))?.textContent ?? "";
        const gradient = (style.match(/--custom-theme-background:\s*([^;]+);/) || [])[1];
        const layer = getComputedStyle(document.querySelector('main[class*="chatContent"]')).backgroundImage.match(
          /^linear-gradient\((rgba?\([^)]*\)|oklab\([^)]*\))/,
        );
        const html = document.documentElement.className;
        const base = /theme-light/.test(html) ? "light" : "ash";
        const tokens = read(dv.tokenProbes());
        delete tokens["bg-chat"]; // computed by the renderer from the gradient
        delete tokens["menu-bg"]; // these two are in PRESET_MODAL_TOKENS; see measureModalPresets
        delete tokens["menu-border"];
        const id = label
          .replace(/ Theme$/, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-");
        out.push(
          `  "${id}": {\n    label: "${label.replace(/ Theme$/, "")}",\n    base: "${base}",\n    gradient: "${gradient}",\n    overlay: "${layer ? dv.hex(layer[1]) : "transparent"}",\n` +
            `    tokens: "${Object.entries(tokens)
              .map(([k, v]) => `${k}=${v}`)
              .join(" ")}",\n  },`,
        );
      }
    } finally {
      unfreeze();
    }
    return dv.show(out.join("\n"));
  };

  /**
   * [token, element, CSS property, pseudo-element] for the modal tokens, read from the open modal.
   * Open /vis-modal-choices (test/fixtures/modals/03-choices.json) first: it is the fixture with
   * radio buttons, checkboxes and a required marker.
   */
  dv.modalProbes = () => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    const q = (s) => d?.querySelector(s) ?? null;
    // Every option holds the dot or check mark; the state is on the option's hidden <input>.
    const option = (kind, checked) =>
      [...(d?.querySelectorAll(`label[class*="${kind}"]`) ?? [])].find((l) => l.querySelector("input")?.checked === checked) ?? null;
    const radioOff = option("radioGroupOption", false)?.querySelector('[class*="outerRadioBase"]') ?? null;
    const radioOn = option("radioGroupOption", true)?.querySelector('[class*="outerRadioBase"]') ?? null;
    const checkOff = option("checkboxOption", false)?.querySelector('[class*="checkboxIndicator"]') ?? null;
    const warning = q('[class*="container"][class*="warning"]');
    return [
      ["modal-scrim", document.querySelector('[class*="scrim"]'), "background-color"],
      ["modal-bg", q('[class*="container"][class*="size-"]'), "background-color"],
      ["modal-close", q("header button"), "color"],
      ["warning-border", warning, "border-top-color"],
      ["text-danger", q('[class*="required"]'), "color"],
      ["control-border", radioOff, "stroke"],
      ["control-on-border", radioOn, "stroke"],
      ["radio-off-bg", radioOff, "fill"],
      ["checkbox-off-bg", checkOff, "background-color"],
    ];
  };

  /** measureBaseThemes for the open modal: prints TABLE rows for the modal tokens. */
  dv.measureModalThemes = async () => {
    if (!document.querySelector('[role="dialog"]')) return "Open /vis-modal-choices first.";
    const saved = dv.tokenProbes;
    dv.tokenProbes = dv.modalProbes;
    try {
      return await dv.measureBaseThemes();
    } finally {
      dv.tokenProbes = saved;
    }
  };

  /**
   * Step 1 of measuring the colour themes' modal tokens. With the "Preview Theme" panel open,
   * clicks every colour theme and keeps its theme CSS in page memory (lost on reload). Then click
   * Exit Preview, open /vis-modal-choices, and run measureModalPresets without reloading.
   */
  dv.capturePresetStyles = async () => {
    const names = [...document.querySelectorAll("[role=radio]")].map((r) => r.getAttribute("aria-label")).filter((n) => n && n !== "Custom Theme");
    const current = () => [...document.querySelectorAll("style")].find((s) => /\.custom-theme-background\s*\{/.test(s.textContent))?.textContent ?? "";
    dv.presetStyles = {};
    for (const label of names) {
      const before = current();
      document.querySelector(`[role=radio][aria-label="${label}"]`).click();
      // The theme CSS takes a varying time to swap; wait until it has changed.
      for (let t = 0; current() === before && t < 4000; t += 100) await new Promise((r) => setTimeout(r, 100));
      await new Promise((r) => setTimeout(r, 400));
      const base = document.documentElement.classList.contains("theme-light") ? "light" : "ash";
      dv.presetStyles[label] = { base, style: current() };
    }
    return `Captured ${Object.keys(dv.presetStyles).length} colour themes. Click Exit Preview, open /vis-modal-choices and run measureModalPresets.`;
  };

  /**
   * Step 2: with a modal open, replays each captured colour theme in the page (the account is not
   * touched) and prints PRESET_MODAL_TOKENS entries for src/theme-presets.ts. With an overflow menu
   * open instead of a modal, prints their menu-bg and menu-border.
   */
  dv.measureModalPresets = async () => {
    if (!dv.presetStyles) return "Run capturePresetStyles first.";
    const modalOpen = !!document.querySelector('[role="dialog"]');
    if (!modalOpen && !document.querySelector('[role="menu"]')) return "Open /vis-modal-choices or an overflow menu first.";
    const wanted = modalOpen ? ["modal-bg", "modal-scrim", "warning-border", "text-danger"] : ["menu-bg", "menu-border"];
    const html = document.documentElement;
    const els = [html, ...document.querySelectorAll('[class*="theme-"]')];
    const orig = els.map((e) => e.className);
    const style = document.createElement("style");
    document.head.appendChild(style);
    const unfreeze = freeze();
    const out = [];
    try {
      for (const [label, { base, style: css }] of Object.entries(dv.presetStyles)) {
        const cls = base === "light" ? ["theme-light", "images-light"] : ["theme-dark", "theme-darker", "images-dark"];
        els.forEach((e) => {
          [...e.classList].filter((c) => /^theme-|^images-/.test(c)).forEach((c) => e.classList.remove(c));
          cls.forEach((c) => e.classList.add(c));
        });
        html.classList.add("custom-theme-background");
        style.textContent = css;
        await frame();
        const tokens = read((modalOpen ? dv.modalProbes() : dv.tokenProbes()).filter(([t]) => wanted.includes(t)));
        const id = label
          .replace(/ Theme$/, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-");
        out.push(`  "${id}": "${Object.entries(tokens).map(([k, v]) => `${k}=${v}`).join(" ")}",`);
      }
    } finally {
      els.forEach((e, i) => (e.className = orig[i]));
      style.remove();
      unfreeze();
    }
    return dv.show(out.join("\n"));
  };

  dv.cleanup = () => {
    document.getElementById("__dv_overlay")?.remove();
    delete window.__dv;
    return "cleaned";
  };
})();
