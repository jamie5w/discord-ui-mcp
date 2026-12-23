# Contributing

Thanks for helping out. The most useful contributions to this project are:

- **Mismatch reports.** A render that doesn't look like Discord, with the payload and a screenshot of the real message.
- **Recalibrations** after Discord changes its client.

For anything bigger than a small fix, please open an issue first so we can agree on the approach before you spend time on it.

## The one rule

Every size, gap and colour in the renderer was measured from the live Discord client. Please don't guess or eyeball a value, and never make a failing test pass by copying the renderer's output into it. When Discord changes, measure Discord again, then change the renderer until it matches.

Pull requests that change layout or colours without measurements from Discord will be asked for them.

## Development setup

```sh
git clone https://github.com/jamie5w/discord-ui-mcp.git
cd discord-ui-mcp
npm install
npm run fetch-fonts
npm run build
npm test
```

You need Node.js 20.12+ and Chrome, Edge or Playwright's Chromium. Without the fonts the tests that measure text will not match Discord.

| Command                                                  | What it does                                                                                             |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run build`                                          | Compiles TypeScript to `dist/`.                                                                          |
| `npm run setup`                                          | Runs the guided installer from source, pointing your MCP clients at this folder's `dist/cli.js`.         |
| `npm run dev`                                            | Runs the server from source with `tsx`.                                                                  |
| `npm test`                                               | Unit tests plus the geometry tests against Discord's measurements.                                       |
| `npm run render -- <outDir> [theme] [width] [filter...]` | Renders every fixture (or those matching a filter) to PNG and HTML.                                      |
| `npx tsx scripts/measure.ts <fixture> <selector...>`     | Prints the renderer's element rects, relative to the message. `GROUPED=1` and `THEME=` change the setup. |
| `node scripts/smoke.mjs <outDir>`                        | End-to-end check: starts `dist/cli.js` as an MCP server and calls each tool.                             |

## Project layout

| What                                                                         | Where                                                                        |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| MCP tools and their input schemas                                            | `src/index.ts`, `src/types.ts`                                               |
| Layout, spacing and sizes (all measured)                                     | `src/render/styles.ts`                                                       |
| Base theme colours (Dark, Ash, Onyx, Light)                                  | `src/themes.ts`                                                              |
| Nitro colour themes                                                          | `src/theme-presets.ts`                                                       |
| Message structure                                                            | `src/render/message.ts`                                                      |
| Markdown and mentions                                                        | `src/render/markdown.ts`                                                     |
| Embeds, components, galleries, files, modals                                 | `src/render/embed.ts`, `components.ts`, `gallery.ts`, `files.ts`, `modal.ts` |
| Discord's limits and component rules                                         | `src/validate.ts`                                                            |
| Test fixtures                                                                | `test/fixtures/`                                                             |
| Measurements taken from Discord                                              | `test/geometry.test.ts`, `test/modal-geometry.test.ts`                       |
| Helpers for measuring in the Discord client                                  | `scripts/calibration/discord-page-helpers.js`                                |
| Command line and guided installer (`init`, `doctor`, `fetch-fonts`, `serve`) | `src/cli.ts`, `src/setup/`                                                   |

A fixture is a JSON file with the API payload in `message`, plus optional `files`, `reactions`, `edit`, `mentioned` and `interaction`. Use the placeholders `{{CHANNEL}}`, `{{BOT}}`, `{{USER}}` and `{{ROLE}}` instead of real IDs; they are filled with stand-in IDs when rendering and real ones when posting. Never commit real IDs.

## Publishing to npm

`npm pack` and `npm publish` clean and rebuild `dist/` first (`prepack`). Before publishing, bump `version` in `package.json` (the server reads its version from there), then check the package with `npm pack --dry-run`: it should hold only `dist/`, `NOTICE`, `LICENSE`, `README.md` and `package.json`, and never any font files.

When an MCP client changes where it keeps its settings, update its entry in `src/setup/clients.ts`.

## Updating after a Discord client update

Discord ships visual changes often and without notice. Passing tests don't prove the renderer still matches, because they compare it with the stored measurements, not with today's Discord. Recalibrate when Discord visibly changes something or when someone reports a mismatch.

### What you need

- A bot in a private test server, and a test channel in it.
- A `.env` file in the repository root (it is git-ignored) with:

  | Key               | Value                                                  |
  | ----------------- | ------------------------------------------------------ |
  | `BOT_TOKEN`       | The test bot's token.                                  |
  | `TESTING_GUILD`   | The test server's ID.                                  |
  | `TESTING_CHANNEL` | The test channel's ID.                                 |
  | `TEST_USER`       | Your test account's user ID, for the mention fixtures. |
  | `TEST_ROLE`       | A coloured, mentionable role your test account has.    |

- Discord open in a desktop browser (Chrome or Edge) on the test channel, logged in as the test account.

Please use a dedicated test account and server. Don't change the account's appearance settings while measuring; the helpers switch themes in the page without saving anything.

### 1. Refresh the fonts and post the fixtures

```sh
npm run fetch-fonts -- --force
mkdir -p out && npm run send-fixtures > out/sent.json
```

`out/sent.json` maps each fixture name to its message ID. Fixtures with an `interaction` field are slash command replies, which a bot can't post on its own. Run `npm run interactions`, which registers a `/vis-…` test command for each one and answers it, then run those commands from your test account. Ephemeral replies only exist until you reload the page, so measure them first.

### 2. Load the measuring helpers

Open DevTools in the Discord tab, paste the contents of `scripts/calibration/discord-page-helpers.js` into the console, then:

```js
__dv.ids = { "01-markdown": "<message id>" /* ...from out/sent.json */ };
```

Scroll to the top of the channel so every fixture is in the page. Discord only keeps messages near the viewport in the DOM, and a missing one shows as `MISSING`.

### 3. Colours

1. `await __dv.measureBaseThemes()` prints the Dark, Ash, Onyx and Light colours in the same format as `TABLE` in `src/themes.ts`. Update what changed. Differences of about 3 per RGB channel on translucent colours are conversion rounding and can be left alone.
2. For the Nitro themes, open User Settings › Appearance › Preview Theme and run `await __dv.measurePresets()`. It steps through every theme and prints `PRESETS` entries for `src/theme-presets.ts`. Click Exit Preview and reload the page afterwards, because the preview can stay applied until a reload.
3. A colour Discord added needs a new token: add it to `TOKEN_DESCRIPTIONS` and `TABLE` in `src/themes.ts`, add a probe in `tokenProbes()` in the helpers, and use `var(--token)` in `styles.ts`.

### 4. Layout

1. Resize the window until a message row is 1264px wide; the geometry tests assume it. Check with `__dv.msg("01-markdown").getBoundingClientRect().width`.
2. For each case in `test/geometry.test.ts`, dump the message with `__dv.dump(__dv.msg("<fixture>"))`. Rects are relative to the message row.
3. Where Discord moved, find the CSS cause (padding, margin, font size, line height, gap) and change `src/render/styles.ts` to match.
4. Update the expected rects in the test **to the values measured in Discord**.
5. While iterating, `npx tsx scripts/measure.ts <fixture> <selectors...>` shows the renderer's rects.

### 5. Verify

1. `npm test`. Every geometry case must be within 0.55px of Discord.
2. `npm run render -- out ash 1264`, and compare the PNGs side by side with Discord. `npm run compare -- <render.png> <screenshot.png> [diff.png]` gives a numeric diff.
3. Render a couple of colour themes too, for example `npm run render -- out sunset 900`.
4. `npm run build && node scripts/smoke.mjs out`.
5. Run `__dv.cleanup()` in the Discord tab and stop the interactions bot.

In the pull request, say which Discord build you measured (Settings, scroll to the bottom of the sidebar) and what changed.

## Adding a Discord feature

1. Add a fixture in `test/fixtures/` that uses the feature, and post it with `npm run send-fixtures -- <name>`.
2. Measure its structure with `__dv.dump` and its colours in all four base themes, plus a couple of colour themes.
3. Implement it in `src/render/`, adding theme tokens if needed, and expose any new input in `src/index.ts` and `src/types.ts`.
4. Add a geometry case with the rects you measured in Discord.
5. Add validation rules to `src/validate.ts` if Discord enforces limits on it.
6. Document it in `docs/reference.md`, and remove it from the README's limitations if it was listed there.

## Things that catch people out

- `getComputedStyle` often reports Discord's colours as `oklab(...)`. Use `__dv.hex` to convert them.
- Buttons, mentions and spoilers animate their colour after a theme switch, so reading too early gives an in-between value. The helpers turn transitions off while measuring.
- Discord's class names end in a build-specific hash (`message_SY_P2T`). Select with `[class*="message"]`, never the full name.
- `tsx` injects `__name` helpers that break functions passed to Playwright's `page.evaluate`. Pass the code as a string instead.
- en-GB pads hours ("05:46") and en-US doesn't ("5:46 AM"). Fixtures render in en-GB and UTC, with "now" fixed at 2026-12-17T12:00Z.
- Colour theme gradients span the whole Discord window but only the image here. That difference is intentional.

## Pull request checklist

- [ ] `npm test` passes.
- [ ] `npm run build` succeeds.
- [ ] Layout or colour changes come with measurements from Discord, and the Discord build you measured.
- [ ] New inputs are documented in `docs/reference.md`.
- [ ] No tokens, real Discord IDs or font files are committed.

## Legal

- Never commit Discord's fonts. They are Discord's property; `fetch-fonts` caches them per user and `.gitignore` blocks font files.
- Never commit `.env` or a bot token.
- By contributing, you agree that your contribution is licensed under this project's [license](LICENSE).
