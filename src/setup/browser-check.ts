import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { browserCandidates } from "../render/browser.js";

export type BrowserCheck = { ok: true; name: string } | { ok: false; errors: string[] };

/** Finds the browser the server will use, the same way the server does, by starting it. */
export async function checkBrowser(): Promise<BrowserCheck> {
  const errors: string[] = [];
  for (const candidate of browserCandidates()) {
    try {
      const browser = await candidate.launch();
      await browser.close();
      return { ok: true, name: candidate.name };
    } catch (err) {
      errors.push(`${candidate.name}: ${(err as Error).message.split("\n")[0]}`);
    }
  }
  return { ok: false, errors };
}

/**
 * Downloads Playwright's headless Chromium (about 100 MB) with the CLI that
 * ships inside playwright-core, so the browser matches its version exactly.
 * Output goes to the terminal so the user sees the download progress.
 */
export function installChromium(): Promise<void> {
  const require = createRequire(import.meta.url);
  const cli = join(dirname(require.resolve("playwright-core/package.json")), "cli.js");
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, "install", "chromium", "--only-shell"], { stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`playwright install exited with code ${code}`))));
  });
}
