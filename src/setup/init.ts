/** The guided installer (`init`) and the read-only health check (`doctor`). */
import * as p from "@clack/prompts";
import { fontDir } from "../fonts.js";
import { VERSION } from "../version.js";
import { checkBrowser, installChromium } from "./browser-check.js";
import { CLIENTS, detectLaunchMode, genericSnippet, serverCommand, type Client, type ClientStatus } from "./clients.js";
import { fetchFonts, fontsInstalled } from "./fetch-fonts.js";
import { openFile, renderTestImage } from "./verify.js";

const REPO = "https://github.com/jamie5w/discord-visualiser-mcp";

export interface InitOptions {
  /** Accept the defaults without asking: fetch fonts, set up every AI application found. */
  yes?: boolean;
  skipFonts?: boolean;
  /** Download Playwright's Chromium if no browser is found (asked when interactive). */
  installBrowser?: boolean;
  /** AI application ids to set up, instead of every one found. */
  clients?: string[];
}

function exitIfCancelled<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) {
    p.cancel("Setup cancelled. Nothing else was changed.");
    process.exit(0);
  }
  return value as Exclude<T, symbol>;
}

function nodeTooOld(): boolean {
  return Number(process.versions.node.split(".")[0]) < 20;
}

export async function runInit(opts: InitOptions = {}): Promise<void> {
  const ask = !opts.yes;
  p.intro(`discord-visualiser-mcp ${VERSION} setup`);

  if (nodeTooOld()) {
    p.cancel(`Node.js ${process.versions.node} is too old. Install Node.js 20 or newer from https://nodejs.org and run this again.`);
    process.exit(1);
  }

  // 1. Browser
  p.log.step(
    "Browser\n" +
      "Why: Discord's desktop app is itself a Chromium browser. Drawing each message in Chrome or\n" +
      "Edge is the only way to get Discord's exact layout and text wrapping. It runs hidden in the\n" +
      "background and no window opens.",
  );
  const s = p.spinner();
  s.start("Looking for Chrome, Edge or Chromium");
  let browser = await checkBrowser();
  if (browser.ok) {
    s.stop(`Browser: ${browser.name}`);
  } else {
    s.stop("No Chrome, Edge or Chromium browser could be started.");
    const install = ask
      ? exitIfCancelled(await p.confirm({ message: "Download Playwright's headless Chromium (about 100 MB) for the renderer?", initialValue: true }))
      : !!opts.installBrowser;
    if (install) {
      try {
        await installChromium();
        browser = await checkBrowser();
      } catch (err) {
        p.log.error(`The Chromium download failed: ${(err as Error).message}`);
      }
    }
    if (browser.ok) p.log.success(`Browser: ${browser.name}`);
    else p.log.warn("Renders will fail until Chrome or Edge is installed, or you run this again and download Chromium.");
  }

  // 2. Fonts
  const dir = fontDir();
  if (await fontsInstalled(dir)) {
    p.log.success(`Discord's fonts are already in ${dir}`);
  } else if (opts.skipFonts) {
    p.log.info("Skipped Discord's fonts. Text will use a fallback font.");
  } else {
    p.log.step(
      "Discord's font\n" +
        "Why: Discord's text uses its own gg sans font, and other fonts wrap lines differently.\n" +
        "It belongs to Discord, so it can't be bundled; this downloads your own copy from\n" +
        "discord.com. It stays on this computer.",
    );
    const wanted = ask
      ? exitIfCancelled(await p.confirm({ message: `Download Discord's fonts to ${dir}?`, initialValue: true }))
      : true;
    if (wanted) {
      s.start("Downloading Discord's fonts");
      try {
        const result = await fetchFonts({ log: (line) => s.message(line.trim()) });
        s.stop(`${result.faces} font faces ready in ${result.dir}`);
      } catch (err) {
        s.error(`Couldn't fetch the fonts: ${(err as Error).message}`);
        p.log.info("Everything else still works. Try again later with `npx discord-visualiser-mcp fetch-fonts`.");
      }
    } else {
      p.log.info("Skipped. Run `npx discord-visualiser-mcp fetch-fonts` any time to add them.");
    }
  }

  // 3. AI applications
  p.log.step(
    "AI applications\n" +
      "Why: so you don't have to edit any settings by hand. This adds the visualiser directly to the\n" +
      "AI applications you already use, so they can preview Discord messages while they build them.\n" +
      "Only its own entry is added to each application's settings, and a .bak copy of the file is kept.",
  );
  const mode = detectLaunchMode();
  const server = serverCommand(mode);
  const statuses = new Map<Client, ClientStatus>();
  s.start("Looking for AI applications");
  for (const client of CLIENTS) statuses.set(client, await client.status());
  const found = CLIENTS.filter((c) => statuses.get(c)!.found);
  s.stop(found.length ? `Found ${found.map((c) => c.name).join(", ")}` : "No supported AI applications found");

  let chosen: Client[];
  if (opts.clients) {
    chosen = CLIENTS.filter((c) => opts.clients!.includes(c.id));
  } else if (!ask) {
    chosen = found;
  } else if (found.length) {
    const ids = exitIfCancelled(
      await p.multiselect({
        message: "Add discord-visualiser to which AI applications?",
        options: CLIENTS.map((c) => {
          const st = statuses.get(c)!;
          return {
            value: c.id,
            label: c.name,
            hint: !st.found ? "not found" : st.configured ? "already set up, will be updated" : st.where,
            disabled: !st.found,
          };
        }),
        initialValues: found.map((c) => c.id),
        required: false,
      }),
    );
    chosen = CLIENTS.filter((c) => ids.includes(c.id));
  } else {
    chosen = [];
  }

  const done: string[] = [];
  for (const client of chosen) {
    try {
      const what = await client.configure(server);
      p.log.success(`${client.name}: ${what}`);
      done.push(client.name);
    } catch (err) {
      p.log.error(`${client.name}: couldn't update it automatically (${(err as Error).message}).`);
      p.note(client.manual(server), `Set up ${client.name} by hand`);
    }
  }
  if (!chosen.length) {
    p.note(genericSnippet(server), "Add this to your AI application's MCP settings");
  }
  if (mode === "local") {
    p.log.info(`Your AI applications will start the visualiser from this folder (${server.args[0]}), so keep it where it is.`);
  }

  // 4. Verify
  if (browser.ok) {
    p.log.step("Test render\nWhy: one sample message proves the browser and font work together.");
    s.start("Rendering a test message");
    try {
      const result = await renderTestImage();
      s.stop(`Test render saved to ${result.path}`);
      for (const w of result.warnings) p.log.warn(w);
      if (ask && exitIfCancelled(await p.confirm({ message: "Open the test image?", initialValue: true }))) openFile(result.path);
    } catch (err) {
      s.error(`The test render failed: ${(err as Error).message.split("\n")[0]}`);
    }
  }

  // 5. Next steps
  const restart = done.length ? `Restart ${done.join(", ")}, then ask` : "Once it's added to your AI application, ask";
  p.note(
    `${restart} something like:\n"Add a /profile command that shows the user's stats."\n` +
      "It previews the reply as it builds it.\n\n" +
      `Check your setup any time with: npx discord-visualiser-mcp doctor`,
    "Next steps",
  );
  p.outro(`If it helps, please star the repo so other Discord developers can find it: ${REPO}`);
}

/** Reports what's installed and set up, without changing anything. Returns false if something essential is missing. */
export async function runDoctor(): Promise<boolean> {
  p.intro(`discord-visualiser-mcp ${VERSION} doctor`);
  let healthy = true;

  if (nodeTooOld()) {
    p.log.error(`Node.js ${process.versions.node}: needs 20 or newer.`);
    healthy = false;
  } else {
    p.log.success(`Node.js ${process.versions.node}`);
  }

  const browser = await checkBrowser();
  if (browser.ok) p.log.success(`Browser: ${browser.name}`);
  else {
    healthy = false;
    p.log.error(`No browser could be started:\n${browser.errors.join("\n")}`);
  }

  const dir = fontDir();
  if (await fontsInstalled(dir)) p.log.success(`Discord's fonts: ${dir}`);
  else p.log.warn(`Discord's fonts are missing from ${dir}. Run \`npx discord-visualiser-mcp fetch-fonts\`.`);

  for (const client of CLIENTS) {
    const st = await client.status();
    if (!st.found) p.log.message(`${client.name}: not found`);
    else if (st.configured) p.log.success(`${client.name}: set up (${st.where})`);
    else p.log.warn(`${client.name}: found but not set up. Run \`npx discord-visualiser-mcp init\`.`);
  }

  p.outro(healthy ? "Ready." : "Something essential is missing; see above.");
  return healthy;
}
