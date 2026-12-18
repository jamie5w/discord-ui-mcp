import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The package root (the folder holding package.json), from both src/ and dist/. */
export const PACKAGE_ROOT = fileURLToPath(new URL("..", import.meta.url));

export const PACKAGE_NAME = "discord-visualiser-mcp";

export const VERSION: string = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
