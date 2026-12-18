import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { closeBrowser } from "../render/browser.js";
import { renderMessages } from "../render/index.js";

/** Renders a sample message end to end and saves it, to prove the install works. */
export async function renderTestImage(): Promise<{ path: string; warnings: string[] }> {
  try {
    const result = await renderMessages(
      [
        {
          message: {
            flags: 32768,
            components: [
              {
                type: 17,
                accent_color: 0x5865f2,
                components: [
                  { type: 10, content: "## discord-visualiser is ready\nYour AI applications can now see Discord messages before your bot sends them." },
                  { type: 14, divider: true, spacing: 1 },
                  {
                    type: 1,
                    components: [{ type: 2, style: 5, label: "Star on GitHub", url: "https://github.com/jamie5w/discord-visualiser-mcp" }],
                  },
                ],
              },
            ],
          },
          author: { name: "Visualiser" },
        },
      ],
      { theme: "dark", width: 640 },
    );
    const path = join(tmpdir(), "discord-visualiser-test.png");
    await writeFile(path, result.png);
    return { path, warnings: result.warnings };
  } finally {
    await closeBrowser();
  }
}

/** Opens a file with the system's default app. */
export function openFile(path: string): void {
  const [cmd, args] =
    process.platform === "win32"
      ? ["cmd", ["/c", "start", "", path]]
      : process.platform === "darwin"
        ? ["open", [path]]
        : ["xdg-open", [path]];
  spawn(cmd, args as string[], { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}
