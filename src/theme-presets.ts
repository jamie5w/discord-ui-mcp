/**
 * Discord's Nitro colour themes (gradient themes), measured from the Discord web client
 * (December 2026) by previewing each theme and reading the computed colour of every UI element.
 *
 * A colour theme paints `gradient` behind the app (fixed to the window) and lays `overlay`
 * over it in the chat area; most other colours are tinted towards the theme's colours.
 * Light themes are built on Light, dark ones on Ash. The command chip of the "used /command"
 * line takes mention-bg and text-link, as in Discord.
 */

export interface PresetData {
  label: string;
  base: "light" | "ash";
  gradient: string;
  overlay: string;
  /** Measured token values, as space-separated key=value pairs. */
  tokens: string;
  note?: string;
}

const BTN_SHARED =
  "bot-tag-bg=#5865f2 bot-tag-fg=#ffffff btn-primary-bg=#5865f2 btn-primary-border=#ffffff14 btn-primary-fg=#ffffff btn-success-bg=#008545 btn-success-border=#ffffff14 btn-success-fg=#ffffff btn-danger-bg=#d22d39 btn-danger-border=#ffffff14 btn-danger-fg=#ffffff btn-secondary-bg=#97979f1f embed-bg=#97979f1f container-bg=#97979f1f ts-bg=#97979f29 img-placeholder=#00000000 ephemeral-bg=#5865f21a ephemeral-bar=#5865f2";
const LIGHT_SHARED = `${BTN_SHARED} btn-secondary-fg=#28282d divider=#97979f3d`;
const DARK_SHARED = `${BTN_SHARED} btn-secondary-fg=#fbfbfb divider=#97979f33`;

export const PRESETS: Record<string, PresetData> = {
  "vice-city": {
    label: "Vice City",
    note: "Limited-time colour theme",
    base: "ash",
    gradient: "linear-gradient(135deg, #4645ff 0%, #af01f3 33.33%, #ff6698 66.67%, #f89a03 100%)",
    overlay: "#000000a3",
    tokens: `select-chip-bg=#101522 mentioned-bg=#94683414 mentioned-bar=#f1b261 ${DARK_SHARED} text-default=#f3f1ee text-strong=#fcf9f5 text-muted=#c2c0c0 text-subtext=#c2c0c0 header-secondary=#b2b0b1 timestamp=#a2a0a2 text-link=#81b2ee mention-bg=#323da23d mention-fg=#c0ccf9 code-bg=#7b8ccb20 code-border=#585f7133 codeblock-fg=#ebe9e6 hl-keyword=#ffb1a8 hl-operator=#ffc0b7 hl-number=#f5b994 hl-function=#b7c4fa hl-string=#9cd2a3 hl-comment=#b4b2b3 spoiler-bg=#3a4153 quote-bar=#757477 embed-border=#585f711f embed-default-accent=#585f7133 btn-secondary-border=#585f710a select-bg=#0000011f select-border=#585f7133 select-fg=#f3f1ee select-placeholder=#c2c0c0 input-placeholder=#adabac container-border=#585f711f`,
  },
  "mint-apple": {
    label: "Mint Apple",
    base: "light",
    gradient: "linear-gradient(180deg, #56b69f 6.15%, #63bc61 48.7%, #9eca67 93.07%)",
    overlay: "#ffffffd9",
    tokens: `select-chip-bg=#f5fdec mentioned-bg=#f6c36514 mentioned-bar=#755420 ${LIGHT_SHARED} text-default=#293736 text-strong=#243231 text-muted=#475758 text-subtext=#475758 header-secondary=#556565 timestamp=#586768 text-link=#0066a8 mention-bg=#809eec3d mention-fg=#244373 code-bg=#c7d6f916 code-border=#b1b9ae66 codeblock-fg=#2e3d3d hl-keyword=#873b32 hl-operator=#7a362e hl-number=#78451e hl-function=#315190 hl-string=#006036 hl-comment=#536263 spoiler-bg=#acb4a9 quote-bar=#92a3a0 embed-border=#b1b9ae47 embed-default-accent=#b1b9ae66 btn-secondary-border=#b1b9ae33 select-bg=#30362905 select-border=#b1b9ae66 select-fg=#293736 select-placeholder=#475758 input-placeholder=#536263 container-border=#b1b9ae47`,
  },
  "citrus-sherbert": {
    label: "Citrus Sherbert",
    base: "light",
    gradient: "linear-gradient(180deg, #f3b336 31.1%, #ee8558 67.09%)",
    overlay: "#ffffffd9",
    tokens: `select-chip-bg=#fcf7ec mentioned-bg=#fcbd6514 mentioned-bar=#804200 ${LIGHT_SHARED} text-default=#382928 text-strong=#342524 text-muted=#584949 text-subtext=#584949 header-secondary=#665656 timestamp=#695959 text-link=#385a99 mention-bg=#8998ec3d mention-fg=#3a3765 code-bg=#cbd3f916 code-border=#b9b3ae66 codeblock-fg=#3e3030 hl-keyword=#8e2121 hl-operator=#821c1d hl-number=#813102 hl-function=#474481 hl-string=#355326 hl-comment=#645454 spoiler-bg=#b3aea9 quote-bar=#a5938f embed-border=#b9b3ae47 embed-default-accent=#b9b3ae66 btn-secondary-border=#b9b3ae33 select-bg=#36322905 select-border=#b9b3ae66 select-fg=#382928 select-placeholder=#584949 input-placeholder=#645454 container-border=#b9b3ae47`,
  },
  "retro-raincloud": {
    label: "Retro Raincloud",
    base: "light",
    gradient: "linear-gradient(148.71deg, #3a7ca1 5.64%, #7f7eb9 26.38%, #7f7eb9 49.92%, #3a7ca1 73.12%)",
    overlay: "#ffffffd9",
    tokens: `select-chip-bg=#ecf6fc mentioned-bg=#edbe7d14 mentioned-bar=#77573d ${LIGHT_SHARED} text-default=#2a3848 text-strong=#263443 text-muted=#49596c text-subtext=#49596c header-secondary=#56667a timestamp=#59697c text-link=#0066bc mention-bg=#7995f93d mention-fg=#274386 code-bg=#c4d3ff16 code-border=#a9b3be66 codeblock-fg=#303f50 hl-keyword=#893e4a hl-operator=#7d3945 hl-number=#7a493a hl-function=#3450a3 hl-string=#00634d hl-comment=#546477 spoiler-bg=#a3aeb9 quote-bar=#94a5b6 embed-border=#a9b3be47 embed-default-accent=#a9b3be66 btn-secondary-border=#a9b3be33 select-bg=#29323605 select-border=#a9b3be66 select-fg=#2a3848 select-placeholder=#49596c input-placeholder=#546477 container-border=#a9b3be47`,
  },
  hanami: {
    label: "Hanami",
    base: "light",
    gradient: "linear-gradient(38.08deg, #efaab3 3.56%, #efd696 35.49%, #a6daa2 68.78%)",
    overlay: "#ffffffd9",
    tokens: `select-chip-bg=#edfdec mentioned-bg=#f0c36514 mentioned-bar=#803e07 ${LIGHT_SHARED} text-default=#392629 text-strong=#352224 text-muted=#59454a text-subtext=#59454a header-secondary=#675257 timestamp=#6a555a text-link=#3d569a mention-bg=#789eec3d mention-fg=#3c3265 code-bg=#c4d6f916 code-border=#aab9ae66 codeblock-fg=#3f2c30 hl-keyword=#8e1824 hl-operator=#82141f hl-number=#812b08 hl-function=#493f82 hl-string=#385028 hl-comment=#655055 spoiler-bg=#a5b4a9 quote-bar=#a78f90 embed-border=#aab9ae47 embed-default-accent=#aab9ae66 btn-secondary-border=#aab9ae33 select-bg=#2a362905 select-border=#aab9ae66 select-fg=#392629 select-placeholder=#59454a input-placeholder=#655055 container-border=#aab9ae47`,
  },
  sunrise: {
    label: "Sunrise",
    base: "light",
    gradient: "linear-gradient(154.19deg, #9f4175 8.62%, #c49064 48.07%, #a6953d 76.04%)",
    overlay: "#ffffffd9",
    tokens: `select-chip-bg=#fcfaec mentioned-bg=#fcc06514 mentioned-bar=#803e1d ${LIGHT_SHARED} text-default=#392631 text-strong=#34222c text-muted=#594553 text-subtext=#594553 header-secondary=#675260 timestamp=#6a5563 text-link=#3d54a2 mention-bg=#899bec3d mention-fg=#3d316d code-bg=#cbd5f916 code-border=#b8b6ae66 codeblock-fg=#3f2c38 hl-keyword=#8e192f hl-operator=#82152b hl-number=#812c1c hl-function=#4a3e8a hl-string=#375033 hl-comment=#65505e spoiler-bg=#b3b1a9 quote-bar=#a78f9a embed-border=#b8b6ae47 embed-default-accent=#b8b6ae66 btn-secondary-border=#b8b6ae33 select-bg=#36342905 select-border=#b8b6ae66 select-fg=#392631 select-placeholder=#594553 input-placeholder=#65505e container-border=#b8b6ae47`,
  },
  candyfloss: {
    label: "Candyfloss",
    base: "light",
    gradient: "linear-gradient(180.14deg, #f4abb8 8.5%, #b1c2fc 94.28%)",
    overlay: "#ffffffd9",
    tokens: `select-chip-bg=#ebeffd mentioned-bg=#ebb77f14 mentioned-bar=#803e0a ${LIGHT_SHARED} text-default=#39262a text-strong=#352225 text-muted=#59454b text-subtext=#59454b header-secondary=#675258 timestamp=#6a555b text-link=#3d559a mention-bg=#7b8ef83d mention-fg=#3c3266 code-bg=#c4d0ff16 code-border=#a8acbe66 codeblock-fg=#3f2c31 hl-keyword=#8e1825 hl-operator=#821421 hl-number=#812c0b hl-function=#493f82 hl-string=#385029 hl-comment=#655056 spoiler-bg=#a3a7b9 quote-bar=#a78f91 embed-border=#a8acbe47 embed-default-accent=#a8acbe66 btn-secondary-border=#a8acbe33 select-bg=#292c3605 select-border=#a8acbe66 select-fg=#39262a select-placeholder=#59454b input-placeholder=#655056 container-border=#a8acbe47`,
  },
  "lofi-vibes": {
    label: "LoFi Vibes",
    base: "light",
    gradient: "linear-gradient(179.52deg, #a4c0f7 7.08%, #a9e4e8 34.94%, #b0e2b8 65.12%, #cfdfa2 96.23%)",
    overlay: "#ffffffd9",
    tokens: `select-chip-bg=#f8fcec mentioned-bg=#f9c36414 mentioned-bar=#6f4f41 ${LIGHT_SHARED} text-default=#243049 text-strong=#202b44 text-muted=#424f6d text-subtext=#424f6d header-secondary=#505d7b timestamp=#52607e text-link=#005abc mention-bg=#849eed3d mention-fg=#243786 code-bg=#c9d6f916 code-border=#b4b9af66 codeblock-fg=#2a3651 hl-keyword=#81354d hl-operator=#743047 hl-number=#72403e hl-function=#3144a3 hl-string=#005a4f hl-comment=#4d5b79 spoiler-bg=#afb4a9 quote-bar=#8c9cb8 embed-border=#b4b9af47 embed-default-accent=#b4b9af66 btn-secondary-border=#b4b9af33 select-bg=#33362905 select-border=#b4b9af66 select-fg=#243049 select-placeholder=#424f6d input-placeholder=#4d5b79 container-border=#b4b9af47`,
  },
  "desert-khaki": {
    label: "Desert Khaki",
    base: "light",
    gradient: "linear-gradient(38.99deg, #e7dbd0 12.92%, #dfd0b2 32.92%, #e0d6a3 52.11%)",
    overlay: "#ffffffd9",
    tokens: `select-chip-bg=#fdf3eb mentioned-bg=#fbba6614 mentioned-bar=#804e00 ${LIGHT_SHARED} text-default=#36332c text-strong=#322f27 text-muted=#56534d text-subtext=#56534d header-secondary=#63615a timestamp=#66645d text-link=#2b659e mention-bg=#8a95eb3d mention-fg=#35416a code-bg=#cbd2f916 code-border=#b9b0ae66 codeblock-fg=#3c3a33 hl-keyword=#903223 hl-operator=#842e1f hl-number=#823e02 hl-function=#424f86 hl-string=#2c5d28 hl-comment=#615f58 spoiler-bg=#b3aba9 quote-bar=#a29f93 embed-border=#b9b0ae47 embed-default-accent=#b9b0ae66 btn-secondary-border=#b9b0ae33 select-bg=#362f2905 select-border=#b9b0ae66 select-fg=#36332c select-placeholder=#56534d input-placeholder=#615f58 container-border=#b9b0ae47`,
  },
  sunset: {
    label: "Sunset",
    base: "ash",
    gradient: "linear-gradient(141.68deg, #48288c 27.57%, #db7f4b 71.25%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#171421 mentioned-bg=#9c673214 mentioned-bar=#f1b162 ${DARK_SHARED} text-default=#f3efee text-strong=#fcf8f5 text-muted=#c2bec0 text-subtext=#c2bec0 header-secondary=#b2afb1 timestamp=#a29fa2 text-link=#81b0ee mention-bg=#3c3da23d mention-fg=#c0caf9 code-bg=#828bcb20 code-border=#615e7033 codeblock-fg=#ebe7e6 hl-keyword=#ffafa8 hl-operator=#ffbeb7 hl-number=#f5b794 hl-function=#b7c2fa hl-string=#9dd0a3 hl-comment=#b4b1b3 spoiler-bg=#434052 quote-bar=#757277 embed-border=#615e701f embed-default-accent=#615e7033 btn-secondary-border=#615e700a select-bg=#0000011f select-border=#615e7033 select-fg=#f3efee select-placeholder=#c2bec0 input-placeholder=#ada9ac container-border=#615e701f`,
  },
  "chroma-glow": {
    label: "Chroma Glow",
    base: "ash",
    gradient: "linear-gradient(128.92deg, #0eb5bf 3.94%, #4c0ce0 26.1%, #a308a7 39.82%, #9a53ff 56.89%, #218be0 76.45%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#141a21 mentioned-bg=#9b6e2c14 mentioned-bar=#ecb66b ${DARK_SHARED} text-default=#ecf3f5 text-strong=#f5fcfc text-muted=#bbc2c7 text-subtext=#bbc2c7 header-secondary=#abb2b8 timestamp=#9ca3a9 text-link=#78b3f5 mention-bg=#3646a23d mention-fg=#b9ceff code-bg=#7f90cb20 code-border=#5e656f33 codeblock-fg=#e4ebed hl-keyword=#fcb4af hl-operator=#fbc3be hl-number=#efbc9c hl-function=#b0c6ff hl-string=#93d4ab hl-comment=#aeb5ba spoiler-bg=#404752 quote-bar=#6f767d embed-border=#5e656f1f embed-default-accent=#5e656f33 btn-secondary-border=#5e656f0a select-bg=#0001011f select-border=#5e656f33 select-fg=#ecf3f5 select-placeholder=#bbc2c7 input-placeholder=#a6adb3 container-border=#5e656f1f`,
  },
  forest: {
    label: "Forest",
    base: "ash",
    gradient: "linear-gradient(162.27deg, #142215 11.2%, #2d4d39 29.93%, #454c32 48.64%, #5a7c58 67.85%, #a98e4b 83.54%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#161e19 mentioned-bg=#9f730614 mentioned-bar=#f1b361 ${DARK_SHARED} text-default=#f3f1ee text-strong=#fcfaf5 text-muted=#c2c0c0 text-subtext=#c2c0c0 header-secondary=#b2b1b1 timestamp=#a2a1a2 text-link=#80b2ee mention-bg=#354f9b3d mention-fg=#c0ccf9 code-bg=#8094c520 code-border=#606a6533 codeblock-fg=#ebe9e6 hl-keyword=#ffb2a8 hl-operator=#ffc0b7 hl-number=#f5ba94 hl-function=#b7c5fa hl-string=#9cd3a3 hl-comment=#b4b3b3 spoiler-bg=#424c48 quote-bar=#757577 embed-border=#606a651f embed-default-accent=#606a6533 btn-secondary-border=#606a650a select-bg=#0001001f select-border=#606a6533 select-fg=#f3f1ee select-placeholder=#c2c0c0 input-placeholder=#adacac container-border=#606a651f`,
  },
  "crimson-moon": {
    label: "Crimson Moon",
    base: "ash",
    gradient: "linear-gradient(64.92deg, #950909 16.17%, #000000 72%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#201516 mentioned-bg=#a7650014 mentioned-bar=#f1ae63 ${DARK_SHARED} text-default=#f4ecee text-strong=#fcf5f5 text-muted=#c2bbc0 text-subtext=#c2bbc0 header-secondary=#b2acb1 timestamp=#a29ca2 text-link=#82adee mention-bg=#4642963d mention-fg=#c1c7f9 code-bg=#898cc220 code-border=#6d5f6133 codeblock-fg=#ece4e6 hl-keyword=#ffaca8 hl-operator=#ffbbb7 hl-number=#f4b595 hl-function=#b8bff9 hl-string=#9dcea4 hl-comment=#b4aeb3 spoiler-bg=#4e4144 quote-bar=#767077 embed-border=#6d5f611f embed-default-accent=#6d5f6133 btn-secondary-border=#6d5f610a select-bg=#0100001f select-border=#6d5f6133 select-fg=#f4ecee select-placeholder=#c2bbc0 input-placeholder=#ada7ac container-border=#6d5f611f`,
  },
  "midnight-blurple": {
    label: "Midnight Blurple",
    base: "ash",
    gradient: "linear-gradient(48.17deg, #5348ca 11.21%, #140730 61.92%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#171421 mentioned-bg=#9c673214 mentioned-bar=#d69d76 ${DARK_SHARED} text-default=#d9d8f7 text-strong=#e1e1fe text-muted=#a8a8c8 text-subtext=#a8a8c8 header-secondary=#9999b9 timestamp=#8989aa text-link=#6997f3 mention-bg=#3c3da23d mention-fg=#a7b2ff code-bg=#828bcb20 code-border=#615e7033 codeblock-fg=#d1d0ef hl-keyword=#e69ab2 hl-operator=#e5a8c1 hl-number=#daa3a1 hl-function=#9faaff hl-string=#81bbae hl-comment=#9b9bbb spoiler-bg=#434052 quote-bar=#5e5e7e embed-border=#615e701f embed-default-accent=#615e7033 btn-secondary-border=#615e700a select-bg=#0000011f select-border=#615e7033 select-fg=#d9d8f7 select-placeholder=#a8a8c8 input-placeholder=#9493b4 container-border=#615e701f`,
  },
  mars: {
    label: "Mars",
    base: "ash",
    gradient: "linear-gradient(170.82deg, #895240 14.61%, #8f4343 74.62%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#1f1716 mentioned-bg=#a6680014 mentioned-bar=#f1b062 ${DARK_SHARED} text-default=#f4eeee text-strong=#fcf7f5 text-muted=#c2bdc0 text-subtext=#c2bdc0 header-secondary=#b2aeb1 timestamp=#a29ea2 text-link=#81afee mention-bg=#4446973d mention-fg=#c0c9f9 code-bg=#888fc320 code-border=#6b626233 codeblock-fg=#ece6e6 hl-keyword=#ffaea8 hl-operator=#ffbdb7 hl-number=#f4b794 hl-function=#b7c1f9 hl-string=#9dd0a3 hl-comment=#b4b0b3 spoiler-bg=#4c4445 quote-bar=#757277 embed-border=#6b62621f embed-default-accent=#6b626233 btn-secondary-border=#6b62620a select-bg=#0100001f select-border=#6b626233 select-fg=#f4eeee select-placeholder=#c2bdc0 input-placeholder=#ada9ac container-border=#6b62621f`,
  },
  dusk: {
    label: "Dusk",
    base: "ash",
    gradient: "linear-gradient(180deg, #665069 12.84%, #91a3d1 85.99%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#1e1521 mentioned-bg=#a4672e14 mentioned-bar=#d6a573 ${DARK_SHARED} text-default=#d7e0f6 text-strong=#dfe8fd text-muted=#a6afc8 text-subtext=#a6afc8 header-secondary=#97a0b9 timestamp=#8890aa text-link=#649ff3 mention-bg=#443fa23d mention-fg=#a5baff code-bg=#878ccb20 code-border=#695f7033 codeblock-fg=#cfd8ee hl-keyword=#e6a2b1 hl-operator=#e5b0c0 hl-number=#daaaa0 hl-function=#9cb2ff hl-string=#7dc2ad hl-comment=#99a2bb spoiler-bg=#4b4152 quote-bar=#5d657e embed-border=#695f701f embed-default-accent=#695f7033 btn-secondary-border=#695f700a select-bg=#0100011f select-border=#695f7033 select-fg=#d7e0f6 select-placeholder=#a6afc8 input-placeholder=#929bb3 container-border=#695f701f`,
  },
  "under-the-sea": {
    label: "Under the Sea",
    base: "ash",
    gradient: "linear-gradient(179.14deg, #647962 1.91%, #588575 48.99%, #6a8482 96.35%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#171e18 mentioned-bg=#9f730014 mentioned-bar=#ecb66a ${DARK_SHARED} text-default=#ecf3f4 text-strong=#f5fcfc text-muted=#bbc2c6 text-subtext=#bbc2c6 header-secondary=#abb3b7 timestamp=#9ca3a8 text-link=#78b4f4 mention-bg=#354f9a3d mention-fg=#b9ceff code-bg=#8094c420 code-border=#616b6433 codeblock-fg=#e4ebec hl-keyword=#fcb4ae hl-operator=#fbc3be hl-number=#efbc9b hl-function=#b0c6ff hl-string=#93d4aa hl-comment=#aeb5ba spoiler-bg=#434c48 quote-bar=#6f767d embed-border=#616b641f embed-default-accent=#616b6433 btn-secondary-border=#616b640a select-bg=#0001001f select-border=#616b6433 select-fg=#ecf3f4 select-placeholder=#bbc2c6 input-placeholder=#a6adb2 container-border=#616b641f`,
  },
  "retro-storm": {
    label: "Retro Storm",
    base: "ash",
    gradient: "linear-gradient(148.71deg, #3a7ca1 5.64%, #58579a 26.38%, #58579a 49.92%, #3a7ca1 73.12%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#151b21 mentioned-bg=#9c6f2b14 mentioned-bar=#d9ae70 ${DARK_SHARED} text-default=#d9eaf5 text-strong=#e1f2fd text-muted=#a8b9c7 text-subtext=#a8b9c7 header-secondary=#98a9b8 timestamp=#899aa9 text-link=#62a9f3 mention-bg=#3647a33d mention-fg=#a5c4ff code-bg=#7f91ca20 code-border=#5f666f33 codeblock-fg=#d1e2ed hl-keyword=#eaacb0 hl-operator=#e8babf hl-number=#ddb49e hl-function=#9cbcff hl-string=#7dcbac hl-comment=#9babba spoiler-bg=#404852 quote-bar=#5e6d7d embed-border=#5f666f1f embed-default-accent=#5f666f33 btn-secondary-border=#5f666f0a select-bg=#0001011f select-border=#5f666f33 select-fg=#d9eaf5 select-placeholder=#a8b9c7 input-placeholder=#93a4b3 container-border=#5f666f1f`,
  },
  "neon-nights": {
    label: "Neon Nights",
    base: "ash",
    gradient: "linear-gradient(180deg, #01a89e 0%, #7d60ba 50%, #b43898 100%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#1f151f mentioned-bg=#a6662814 mentioned-bar=#ecb66a ${DARK_SHARED} text-default=#ecf3f4 text-strong=#f5fcfc text-muted=#bbc2c6 text-subtext=#bbc2c6 header-secondary=#abb3b7 timestamp=#9ca3a8 text-link=#78b4f4 mention-bg=#4740a03d mention-fg=#b9ceff code-bg=#898cc920 code-border=#6c5f6d33 codeblock-fg=#e4ebec hl-keyword=#fcb4ae hl-operator=#fbc3be hl-number=#efbc9b hl-function=#b0c6ff hl-string=#93d4aa hl-comment=#aeb5ba spoiler-bg=#4d414f quote-bar=#6f767d embed-border=#6c5f6d1f embed-default-accent=#6c5f6d33 btn-secondary-border=#6c5f6d0a select-bg=#0100011f select-border=#6c5f6d33 select-fg=#ecf3f4 select-placeholder=#bbc2c6 input-placeholder=#a6adb2 container-border=#6c5f6d1f`,
  },
  "strawberry-lemonade": {
    label: "Strawberry Lemonade",
    base: "ash",
    gradient: "linear-gradient(161.03deg, #af1a6c 18.79%, #c26b20 49.76%, #e7a525 80.72%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#20151c mentioned-bg=#a6652114 mentioned-bar=#f1b361 ${DARK_SHARED} text-default=#f3f1ee text-strong=#fcfaf5 text-muted=#c2c0c0 text-subtext=#c2c0c0 header-secondary=#b2b0b1 timestamp=#a2a1a2 text-link=#81b2ee mention-bg=#47409d3d mention-fg=#c0ccf9 code-bg=#898cc720 code-border=#6c5e6a33 codeblock-fg=#ebe9e6 hl-keyword=#ffb1a8 hl-operator=#ffc0b7 hl-number=#f5b994 hl-function=#b7c4fa hl-string=#9cd2a3 hl-comment=#b4b3b3 spoiler-bg=#4d414c quote-bar=#757477 embed-border=#6c5e6a1f embed-default-accent=#6c5e6a33 btn-secondary-border=#6c5e6a0a select-bg=#0100011f select-border=#6c5e6a33 select-fg=#f3f1ee select-placeholder=#c2c0c0 input-placeholder=#adabac container-border=#6c5e6a1f`,
  },
  aurora: {
    label: "Aurora",
    base: "ash",
    gradient: "linear-gradient(239.16deg, #062053 10.39%, #191fbb 26.87%, #13929a 48.31%, #218573 64.98%, #051a81 92.5%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#131821 mentioned-bg=#9a6c2e14 mentioned-bar=#d5a274 ${DARK_SHARED} text-default=#d6ddf6 text-strong=#dfe5fe text-muted=#a6acc8 text-subtext=#a6acc8 header-secondary=#979db9 timestamp=#878eaa text-link=#659cf3 mention-bg=#3544a23d mention-fg=#a5b7ff code-bg=#7e8fcb20 code-border=#5d637033 codeblock-fg=#cfd5ee hl-keyword=#e69fb2 hl-operator=#e4adc1 hl-number=#d9a7a0 hl-function=#9cafff hl-string=#7dbfae hl-comment=#999fbb spoiler-bg=#3f4552 quote-bar=#5c627e embed-border=#5d63701f embed-default-accent=#5d637033 btn-secondary-border=#5d63700a select-bg=#0000011f select-border=#5d637033 select-fg=#d6ddf6 select-placeholder=#a6acc8 input-placeholder=#9298b4 container-border=#5d63701f`,
  },
  sepia: {
    label: "Sepia",
    base: "ash",
    gradient: "linear-gradient(69.98deg, #857664 14.14%, #5b4421 60.35%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#1e1b17 mentioned-bg=#a66d0014 mentioned-bar=#f1b261 ${DARK_SHARED} text-default=#f3f0ee text-strong=#fcf9f5 text-muted=#c2bfc0 text-subtext=#c2bfc0 header-secondary=#b2b0b1 timestamp=#a2a0a2 text-link=#81b1ee mention-bg=#414a993d mention-fg=#c0cbf9 code-bg=#8791c420 code-border=#6a666433 codeblock-fg=#ebe8e6 hl-keyword=#ffb0a8 hl-operator=#ffbfb7 hl-number=#f5b994 hl-function=#b7c3fa hl-string=#9dd1a3 hl-comment=#b4b2b3 spoiler-bg=#4b4847 quote-bar=#757377 embed-border=#6a66641f embed-default-accent=#6a666433 btn-secondary-border=#6a66640a select-bg=#0101001f select-border=#6a666433 select-fg=#f3f0ee select-placeholder=#c2bfc0 input-placeholder=#adaaac container-border=#6a66641f`,
  },
  "blurple-twilight": {
    label: "Blurple Twilight",
    base: "ash",
    gradient: "linear-gradient(47.61deg, #2c3fe7 11.18%, #261d83 64.54%)",
    overlay: "#000000cc",
    tokens: `select-chip-bg=#121422 mentioned-bg=#97683314 mentioned-bar=#d4a075 ${DARK_SHARED} text-default=#d6dbf6 text-strong=#dfe3fe text-muted=#a6aac8 text-subtext=#a6aac8 header-secondary=#969bb9 timestamp=#878caa text-link=#659af3 mention-bg=#363da23d mention-fg=#a5b4ff code-bg=#7e8bcb20 code-border=#5b5e7133 codeblock-fg=#ced3ee hl-keyword=#e59db2 hl-operator=#e4abc1 hl-number=#d8a5a1 hl-function=#9cacff hl-string=#7ebdae hl-comment=#999dbb spoiler-bg=#3d4153 quote-bar=#5c607e embed-border=#5b5e711f embed-default-accent=#5b5e7133 btn-secondary-border=#5b5e710a select-bg=#0000011f select-border=#5b5e7133 select-fg=#d6dbf6 select-placeholder=#a6aac8 input-placeholder=#9196b4 container-border=#5b5e711f`,
  },
};

/**
 * Modal colours per colour theme, measured by replaying each theme's CSS with a modal open
 * (December 2026). Other modal colours either use the tokens above or are not tinted by
 * colour themes (they keep the base theme's value).
 */
export const PRESET_MODAL_TOKENS: Record<string, string> = {
  "vice-city": "menu-bg=#151a28 menu-border=#585f7170 modal-bg=#121725 modal-scrim=#000001b8 warning-border=#94683452 text-danger=#fda097",
  "mint-apple": "menu-bg=#f7ffee menu-border=#b1b9ae85 modal-bg=#f7ffee modal-scrim=#30362985 warning-border=#f6c3655c text-danger=#923f36",
  "citrus-sherbert": "menu-bg=#fff9ee menu-border=#b9b3ae85 modal-bg=#fff9ee modal-scrim=#36322985 warning-border=#fcbd655c text-danger=#9a2425",
  "retro-raincloud": "menu-bg=#eef9ff menu-border=#a9b3be85 modal-bg=#eef9ff modal-scrim=#29323685 warning-border=#edbe7d5c text-danger=#94424e",
  "hanami": "menu-bg=#f0ffee menu-border=#aab9ae85 modal-bg=#f0ffee modal-scrim=#2a362985 warning-border=#f0c3655c text-danger=#9a1b27",
  "sunrise": "menu-bg=#fffcee menu-border=#b8b6ae85 modal-bg=#fffcee modal-scrim=#36342985 warning-border=#fcc0655c text-danger=#9a1c33",
  "candyfloss": "menu-bg=#eef2ff menu-border=#a8acbe85 modal-bg=#eef2ff modal-scrim=#292c3685 warning-border=#ebb77f5c text-danger=#9a1b28",
  "lofi-vibes": "menu-bg=#fbffee menu-border=#b4b9af85 modal-bg=#fbffee modal-scrim=#33362985 warning-border=#f9c3645c text-danger=#8c3951",
  "desert-khaki": "menu-bg=#fff6ee menu-border=#b9b0ae85 modal-bg=#fff6ee modal-scrim=#362f2985 warning-border=#fbba665c text-danger=#9b3627",
  "sunset": "menu-bg=#1c1927 menu-border=#615e7070 modal-bg=#1a1725 modal-scrim=#000001b8 warning-border=#9c673252 text-danger=#fd9f97",
  "chroma-glow": "menu-bg=#1a1f27 menu-border=#5e656f70 modal-bg=#171d24 modal-scrim=#000101b8 warning-border=#9b6e2c52 text-danger=#f8a49e",
  "forest": "menu-bg=#1b241f menu-border=#606a6570 modal-bg=#19211c modal-scrim=#000100b8 warning-border=#9f730652 text-danger=#fda197",
  "crimson-moon": "menu-bg=#251a1b menu-border=#6d5f6170 modal-bg=#221719 modal-scrim=#010000b8 warning-border=#a7650052 text-danger=#fc9c97",
  "midnight-blurple": "menu-bg=#1c1927 menu-border=#615e7070 modal-bg=#1a1725 modal-scrim=#000001b8 warning-border=#9c673252 text-danger=#e28aa2",
  "mars": "menu-bg=#241d1c menu-border=#6b626270 modal-bg=#221a1a modal-scrim=#010000b8 warning-border=#a6680052 text-danger=#fd9e97",
  "dusk": "menu-bg=#231a27 menu-border=#695f7070 modal-bg=#201724 modal-scrim=#010001b8 warning-border=#a4672e52 text-danger=#e392a1",
  "under-the-sea": "menu-bg=#1c241e menu-border=#616b6470 modal-bg=#19211b modal-scrim=#000100b8 warning-border=#9f730052 text-danger=#f8a49d",
  "retro-storm": "menu-bg=#1a2027 menu-border=#5f666f70 modal-bg=#171d24 modal-scrim=#000101b8 warning-border=#9c6f2b52 text-danger=#e69ca0",
  "neon-nights": "menu-bg=#251a25 menu-border=#6c5f6d70 modal-bg=#221722 modal-scrim=#010001b8 warning-border=#a6662852 text-danger=#f8a49d",
  "strawberry-lemonade": "menu-bg=#251a22 menu-border=#6c5e6a70 modal-bg=#221720 modal-scrim=#010001b8 warning-border=#a6652152 text-danger=#fda097",
  "aurora": "menu-bg=#191e27 menu-border=#5d637070 modal-bg=#161b24 modal-scrim=#000001b8 warning-border=#9a6c2e52 text-danger=#e28fa1",
  "sepia": "menu-bg=#23201d menu-border=#6a666470 modal-bg=#211d1b modal-scrim=#010100b8 warning-border=#a66d0052 text-danger=#fda097",
  "blurple-twilight": "menu-bg=#171a28 menu-border=#5b5e7170 modal-bg=#151725 modal-scrim=#000001b8 warning-border=#97683352 text-danger=#e18da2",
};

/** Parses a measured token string into a record. */
export function parsePresetTokens(s: string): Record<string, string> {
  return Object.fromEntries(s.split(/\s+/).filter(Boolean).map((p) => p.split("=") as [string, string]));
}

/** Blends `over` (#rrggbbaa) onto the average colour of the gradient's stops, for a solid stand-in. */
export function flattenBackground(gradient: string, over: string): string {
  const stops = [...gradient.matchAll(/#([0-9a-f]{6})/gi)].map((m) => [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)));
  const avg = [0, 1, 2].map((c) => stops.reduce((s, x) => s + x[c], 0) / stops.length);
  const o = [0, 2, 4].map((i) => parseInt(over.slice(1 + i, 3 + i), 16));
  const a = over.length === 9 ? parseInt(over.slice(7, 9), 16) / 255 : 1;
  return "#" + avg.map((v, i) => Math.round(o[i] * a + v * (1 - a)).toString(16).padStart(2, "0")).join("");
}
