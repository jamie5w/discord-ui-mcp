# discord-visualiser-mcp: notes for AI agents

A stdio MCP server that renders Discord messages (markdown, embeds, components, Components V2, interactions) to PNGs that match the Discord client. The renderer is HTML and CSS screenshotted in Chromium with Discord's own fonts.

**The one rule:** every size, spacing and colour in the renderer was measured from the live Discord client. Never guess or eyeball a value, and never "fix" a test by copying the renderer's output into it. When Discord changes, re-measure Discord, then change the renderer until it matches.

## Commands

```sh
npm run fetch-fonts      # Discord's gg sans / gg mono into the user cache (never into the repo)
npm run build            # tsc -> dist/
npm test                 # vitest: markdown, validation, matrix, and geometry against Discord measurements
npm run render -- <outDir> [theme] [width] [filter...]   # every fixture to PNG + HTML
npx tsx scripts/measure.ts <fixture> <selector...>       # renderer rects relative to the message <li>
npm run send-fixtures [-- filter...]                     # bot posts fixtures to the test channel
npm run interactions                                     # bot answers the fixtures' test slash commands
node scripts/smoke.mjs <outDir>                          # end-to-end MCP client check against dist/
```

## Where things live

| What | Where |
|---|---|
| Layout, spacing, sizes (all measured) | `src/render/styles.ts` (`BASE_CSS`) |
| Base theme colours: Dark, Ash, Onyx, Light | `src/themes.ts`, `TABLE` (one column per theme) |
| Nitro colour themes (gradients) | `src/theme-presets.ts`, `PRESETS` |
| Tokens derived rather than measured | `themeTokens()` in `src/themes.ts`: presets get `command-bg` = `mention-bg`, `command-fg` = `text-link`, and `bg-chat` flattened from gradient plus overlay |
| Colours reused from other tokens in CSS | interaction connector line = `quote-bar`; ephemeral footer = `header-secondary`; dismiss link = `text-link` |
| Message structure | `src/render/message.ts` (header, interaction line, ephemeral footer, accessories order) |
| Markdown, mentions | `src/render/markdown.ts` |
| Embeds; legacy and V2 components; galleries; files | `src/render/embed.ts`, `components.ts`, `gallery.ts`, `files.ts` |
| Discord limits | `src/validate.ts` |
| MCP tools and schemas | `src/index.ts` |
| Fixtures | `test/fixtures/*.json`, loaded by `test/load-fixture.ts` |
| Discord measurements | `test/geometry.test.ts` (`CASES`) |
| Browser measuring helpers | `scripts/calibration/discord-page-helpers.js` |

Fixture fields: `message` (the API payload), `files`, `reactions`, `edit`, `mentioned`, `interaction`. Placeholders `{{CHANNEL}}`, `{{BOT}}`, `{{USER}}` and `{{ROLE}}` are filled with stand-in IDs when rendering and with real IDs when sending. Never write real IDs into fixtures or tests.

## Safety rules

- Never print, log or commit `.env` (`BOT_TOKEN`). Show key names only.
- Never commit Discord's fonts (`*.woff2` etc.); `.gitignore` covers them. They are Discord's property and are only cached locally.
- The bot may post fixtures to the test channel. Running slash commands or typing anything as the user's test account sends messages on their behalf: ask the user first, every session.
- Don't change the test account's settings (theme, appearance). Switch themes by toggling classes in the page (the helpers do this), or with the Appearance "Preview Theme" panel, which is not saved.
- Creating roles or changing server settings in the test server needs the user's OK.

## Recalibrating against Discord

Do this when Discord changes its look, or when a user reports a mismatch. Passing tests do **not** mean the renderer still matches: they compare the renderer with stored measurements, not with today's Discord.

### 1. Set up

1. `.env` needs `BOT_TOKEN`, `TESTING_CHANNEL` and `TESTING_GUILD` (or pass `--guild`). For the mention and interaction fixtures, set `TEST_USER` (the test account) and `TEST_ROLE` (a coloured, mentionable role the test account has) in the environment.
2. Run `npm run fetch-fonts -- --force`; Discord may have changed the font files.
3. Have the user open the test channel in Chrome with the Claude in Chrome extension connected. Work in that tab.

### 2. Put the fixtures in the channel

1. Run `mkdir -p out && npm run send-fixtures > out/sent.json` and keep the printed name-to-message-ID map.
2. Fixtures with `interaction` (17 to 20) are slash command replies and can't be posted by the bot. Run `npm run interactions` in the background, ask the user's permission, then run each `/vis-...` command from the test account. The bot prints the reply message IDs.
3. Ephemeral replies exist only in that browser session and vanish on reload. Measure them before reloading.

### 3. Load the helpers into the page

1. Read `scripts/calibration/discord-page-helpers.js` and run its contents with the JavaScript tool in the Discord tab.
2. Set `__dv.ids = { "01-markdown": "<id>", ... }` from step 2.
3. Scroll the chat to the top so every fixture message is in the page. Discord only renders messages near the viewport, so a missing message reads as `MISSING`.
4. Long output goes through `__dv.show(text)`; read it with `get_page_text`.

### 4. Colours

1. Reload the page if a theme preview was used (see the gotchas).
2. Run `await __dv.measureBaseThemes()`. It prints rows in `TABLE` format for Dark, Ash, Onyx and Light; compare them with `src/themes.ts` and update the differences.
3. A difference of up to about 3 per RGB channel on translucent colours is conversion rounding; leave those alone.
4. For colour themes, open User Settings › Appearance › Preview Theme, then run `await __dv.measurePresets()`. It clicks every theme and prints `PRESETS` entries. Replace the changed entries in `src/theme-presets.ts`; the printed full token strings can replace the shared-prefix form. Then click Exit Preview and **reload**.
5. A new token means: add it to `TOKEN_DESCRIPTIONS` and `TABLE`, add a probe in `tokenProbes()` in the helpers, use `var(--token)` in `styles.ts`, and re-measure the presets.

### 5. Layout

1. Make the Discord window wide enough that a message `<li>` is **1264px wide**; the geometry tests assume it. Check with `__dv.msg("01-markdown").getBoundingClientRect().width`.
2. For each case in `test/geometry.test.ts`, dump the message: `__dv.show(__dv.dump(__dv.msg("<fixture>")))`. Rects are relative to the `<li>`, depth is shown with `·`, and class names have their hash suffix removed.
3. Compare the rects with the test's expected values. Where Discord moved, find the CSS cause in the dump (padding, margin, font size, line height, gap) and change `styles.ts` to match.
4. Then update the expected rects in the test **to the values measured in Discord**.
5. Use `npx tsx scripts/measure.ts <fixture> <selectors...>` (`GROUPED=1` for a grouped message, `THEME=` to pick a theme) to see the renderer's rects while iterating.
6. Grouping matters: in Discord, the first message of a group has the header (`grouped: false` in the test); the following ones are grouped.

### 6. New Discord features

1. Add a fixture (`test/fixtures/NN-name.json`) and post it, or add `interaction` to make it a slash command reply.
2. Measure its structure with `__dv.dump`, and its colours in all four themes by adding probes and running `measureBaseThemes`; check the colour themes too.
3. Implement it in `src/render/`, add tokens if needed, and expose any new input in `src/index.ts` and `src/types.ts`.
4. Add a geometry case with Discord's rects.
5. Document it in the README.

### 7. Verify

1. `npm test`. Every geometry case must be within 0.55px of Discord.
2. `npm run render -- out ash 1264`, then compare the PNGs with screenshots of the same fixtures in Discord (use `zoom` on small regions). For a numeric check, use the `compare_images` tool.
3. `npm run render -- out <colour-theme> 900 <filter>` for a couple of colour themes.
4. `npm run build && node scripts/smoke.mjs out` for the end-to-end MCP check.
5. Clean up: run `__dv.cleanup()` in the page, stop the interactions bot, and close any tab you opened.

## Gotchas learned the hard way

- **Colours come back as `oklab(...)`.** `getComputedStyle` reports many of Discord's colours in OKLab. `__dv.hex` converts them; a canvas `fillStyle` round trip does not.
- **CSS transitions.** Buttons, mentions and spoilers animate colour after a theme switch. Reading too early gives an in-between colour. The helpers turn transitions off while measuring; keep it that way.
- **Theme preview lingers.** After Exit Preview, the colour theme can stay applied to the page (class `custom-theme-background` on `<html>`) until reload. `measureBaseThemes` refuses to run while it is applied.
- **Virtualised message list.** Only messages near the viewport are in the page.
- **Discord class names** end in a build-specific hash (`message_SY_P2T`); select with `[class*="message"]`, never the full name.
- **Claude in Chrome limits.** JavaScript results are cut at about 1000 characters, results that look like cookies or query strings are blocked, the page's CSP blocks fetches to localhost, and `get_page_text` strips indentation (hence `·` for depth).
- **tsx and `page.evaluate`.** tsx adds `__name` helpers that break functions passed to `page.evaluate` in scripts and tests; pass code as a string.
- **Behaviour already matched in code:**
  - An ephemeral message that mentions the viewer gets the mention highlight, not the ephemeral one, and keeps the footer.
  - A message with an interaction line always starts a new group.
  - Role colour 0 renders as a normal mention.
- **Galleries.** Single images are rounded to whole pixels by the layout script. Square grids narrow the gallery only from 6 items up. Discord's media proxy can crop images a pixel differently; don't chase that.
- **Time format.** en-GB pads hours ("05:46") and en-US does not ("5:46 AM"); fixtures render with en-GB and UTC, with "now" fixed at 2026-12-17T12:00Z.
- **Colour theme gradients** span the Discord window; the renderer spans them over the image. That is intentional, not a bug.
