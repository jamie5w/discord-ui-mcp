import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Only this checkout's tests: git worktrees kept in .worktrees/ have their own copies.
    include: ["test/**/*.test.ts"],
  },
});
