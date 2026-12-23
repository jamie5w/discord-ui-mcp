/**
 * Stylesheet for the renderer. Every size and spacing value here was measured
 * from the Discord web client (computed styles of the real elements), so the
 * layout matches Discord's pixel for pixel when the gg sans fonts are present.
 *
 * Colours come from theme tokens (see themes.ts) via CSS variables.
 */
import type { ThemeTokens } from "../themes.js";

export function themeCss(tokens: ThemeTokens, selector = ":root"): string {
  return `${selector}{${Object.entries(tokens)
    .map(([k, v]) => `--${k}:${v}`)
    .join(";")}}`;
}

const FONT = `"gg sans","Noto Sans","Helvetica Neue",Helvetica,Arial,sans-serif`;
const MONO = `"gg mono","Source Code Pro",Consolas,"Andale Mono WT","Andale Mono","Lucida Console","Lucida Sans Typewriter","DejaVu Sans Mono","Bitstream Vera Sans Mono","Liberation Mono","Nimbus Mono L",Monaco,"Courier New",Courier,monospace`;

export const BASE_CSS = /* css */ `
html,body{margin:0;padding:0}
body{font-family:${FONT};font-size:16px;line-height:16px;color:var(--text-default);text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased;background:transparent}
.chat{container:chat/inline-size;background:linear-gradient(var(--bg-overlay),var(--bg-overlay)),var(--bg-gradient),var(--bg-chat);color:var(--text-default);overflow:hidden}
.chat.transparent{background:transparent}

/* ---------- theme and width grid ---------- */
#root.matrix{display:inline-grid;gap:16px;padding:16px;background:#0e0e10;align-items:start}
.matrix .panel{display:flex;flex-direction:column;gap:8px;min-width:0}
.matrix .panel-label{color:#dbdee1;font-size:14px;font-weight:600;line-height:18px;white-space:nowrap}
.matrix .panel-label .panel-sub{color:#949ba4;font-weight:500}
.matrix .chat{border-radius:8px}
ol.messages{list-style:none;margin:0;padding:0}
img{display:block}

/* ---------- message ---------- */
.message{position:relative;min-height:22px;padding:2px 24px 2px 72px;word-wrap:break-word;flex:0 0 auto}
.message{border-radius:0 4px 4px 0}
.message.group-start{min-height:44px;margin-top:17px}
/* An ephemeral message that mentions the viewer takes the mention highlight, as in Discord. */
.message.ephemeral{background:var(--ephemeral-bg)}
.message.mentioned{background:var(--mentioned-bg)}
.message.mentioned::before,.message.ephemeral::before{content:"";position:absolute;left:0;top:0;width:2px;height:100%;background:var(--ephemeral-bar)}
.message.mentioned::before{background:var(--mentioned-bar)}
.message.has-command .avatar{top:24px}
.executed-command{position:relative;display:flex;align-items:center;margin:0 0 4px;color:var(--text-default);font-size:14px;font-weight:400;line-height:18px;white-space:pre}
.executed-command::before{content:"";position:absolute;left:-36px;top:9px;box-sizing:border-box;width:33px;height:12px;margin:-1px 4px -2px -1px;border-left:2px solid var(--quote-bar);border-top:2px solid var(--quote-bar);border-top-left-radius:6px}
.executed-command .ec-avatar{width:16px;height:16px;margin-right:4px;border-radius:50%;flex:0 0 auto;object-fit:cover}
.executed-command .ec-username{margin-right:4px;color:var(--text-strong);font-weight:500}
.executed-command .ec-command{display:inline-flex;align-items:center;padding:0 2px;border-radius:3px;background:var(--command-bg);color:var(--command-fg);font-weight:500}
.executed-command .ec-icon{display:block;margin-right:3px;flex:0 0 auto}
.ephemeral-footer{margin-top:4px;color:var(--header-secondary);font-size:12px;font-weight:400;line-height:12px}
.ephemeral-footer .eph-icon{display:inline;margin-right:4px;vertical-align:text-bottom}
.ephemeral-footer .dismiss{color:var(--text-link)}
.messages>li:first-child>.message.group-start{margin-top:0}
.message .avatar{position:absolute;left:16px;top:2px;margin-top:2px;width:40px;height:40px;border-radius:50%;overflow:hidden;object-fit:cover}
.message .header{position:relative;display:block;margin:0;min-height:22px;color:var(--header-secondary);font-size:16px;font-weight:400;line-height:22px;white-space:break-spaces;overflow:hidden}
.header .header-text{display:inline;margin-right:4px}
.header .username{position:relative;display:inline;color:var(--text-strong);font-size:16px;font-weight:500;line-height:22px;overflow:hidden}
.header .bot-tag{display:inline-flex;position:relative;top:1.6px;margin:2px 0 0 4px;padding:0 4.4px;height:15px;border-radius:4px;background:var(--bot-tag-bg);color:var(--bot-tag-fg);font-size:10px;text-transform:uppercase;align-items:center;vertical-align:top;flex:0 0 auto}
.header .bot-tag-text{position:relative;font-size:12.8px;font-weight:600;line-height:15px;vertical-align:top}
.header .header-timestamp{display:inline-block;height:20px;margin-left:4px;color:var(--timestamp);font-size:12px;font-weight:500;line-height:22px;vertical-align:baseline}
.message-content{position:relative;margin-left:-72px;padding-left:72px;overflow:hidden}
.edited-ts{display:inline-block;height:20px;color:var(--timestamp);font-size:12px;font-weight:500}
.edited-ts .edited{font-size:10px;font-weight:400;line-height:10px}

/* ---------- markup ---------- */
.markup{font-size:16px;line-height:22px;color:var(--text-default);white-space:break-spaces;word-wrap:break-word;-webkit-user-select:text}
.markup strong{font-weight:700}
.markup em{font-style:italic}
.markup u{text-decoration:underline}
.markup s{text-decoration:line-through}
.markup h1,.markup h2,.markup h3{margin:16px 0 8px;line-height:1.375em;color:var(--text-strong);font-weight:600}
.markup h1{font-size:24px}
.markup h2{font-size:20px}
.markup h3{font-size:16px}
.markup h1:first-child,.markup h2:first-child{margin-top:8px}
.markup h3:first-child{margin-top:4px}
.markup small{display:block;font-size:14px;line-height:19.25px;color:var(--text-subtext)}
.markup a.anchor{color:var(--text-link);text-decoration:none}
.markup code.inline{margin:-0.2em 0;padding:0 0.2em;border:1px solid var(--code-border);border-radius:4px;background:var(--code-bg);font-family:${MONO};font-size:0.85em;line-height:18px;white-space:pre-wrap;text-indent:0}
.markup pre{box-sizing:border-box;max-width:90%;margin:6px 0 0;border-radius:4px;font-family:${MONO};font-size:12px;line-height:16px;white-space:pre-wrap}
.markup .code-container{position:relative;max-width:960px}
.markup code.code-block{display:block;box-sizing:border-box;padding:7px;border:1px solid var(--code-border);border-radius:4px;background:var(--code-bg);color:var(--codeblock-fg);font-family:${MONO};font-size:14px;line-height:18px;overflow:hidden;white-space:pre-wrap;text-indent:0}
.hl-k{color:var(--hl-keyword)}.hl-o{color:var(--hl-operator)}.hl-n{color:var(--hl-number)}.hl-f{color:var(--hl-function)}.hl-s{color:var(--hl-string)}.hl-c{color:var(--hl-comment)}
.markup .blockquote-container{display:flex;margin:4px 0}
.markup .blockquote-divider{min-width:4px;width:4px;border-radius:4px;background:var(--quote-bar)}
.markup blockquote{box-sizing:border-box;max-width:90%;margin:0;padding:0 8px 0 12px;color:var(--text-muted);text-indent:0}
.markup ul,.markup ol{margin:4px 0 0 16px;padding:0;list-style-position:outside}
.markup ul{list-style-type:disc}
.markup ul ul{list-style-type:circle}
.markup ul ul ul{list-style-type:square}
.markup ol{list-style-type:decimal}
.markup li{margin:0 0 4px}
.markup .mention{padding:0 2px;border-radius:3px;background:var(--mention-bg);color:var(--mention-fg);font-weight:500;unicode-bidi:plaintext}
.markup .nowrap{white-space:nowrap}
.markup .channel-icon{display:inline;width:16px;height:16px;margin:0 4px 3.2px 0;vertical-align:middle;overflow:hidden}
.markup .md-timestamp{padding:0 2px;border-radius:3px;background:var(--ts-bg)}
.markup .spoiler{border-radius:4px;background:var(--spoiler-bg)}
.markup .spoiler .spoiler-inner{color:transparent}
.markup .spoiler .spoiler-inner *{opacity:0}
.markup .spoiler.revealed{background:var(--spoiler-revealed-bg)}
.markup .spoiler.revealed .spoiler-inner{color:inherit}
.markup .spoiler.revealed .spoiler-inner *{opacity:1}
.emoji-container{display:inline-block}
img.emoji{display:inline;width:1.375em;height:1.375em;vertical-align:bottom;object-fit:contain}
.emoji-container.jumbo{width:48px;height:48px;vertical-align:middle}
.emoji-container.jumbo img.emoji{width:48px;height:48px;min-height:48px}

/* ---------- accessories (embeds + components) ---------- */
.accessories{display:grid;grid-template-columns:minmax(0,1fr);position:relative;padding:2px 0;row-gap:4px}

/* ---------- embeds ---------- */
.embed{display:grid;position:relative;box-sizing:border-box;max-width:max-content;border:1px solid var(--embed-border);border-left:4px solid var(--embed-default-accent);border-radius:4px;background:var(--embed-bg);color:var(--text-default);line-height:22px;white-space:break-spaces}
.embed .grid-container{max-width:516px;min-width:0}
.embed .grid{display:grid;grid-template-columns:auto;grid-template-rows:auto;padding:2px 16px 16px 12px;overflow:hidden}
.embed .grid.has-thumbnail{grid-template-columns:minmax(0,1fr) min-content}
.embed .embed-margin{margin-top:8px}
.embed .embed-author{display:flex;align-items:center;grid-column:1/1;min-width:0}
.embed .embed-author-icon{width:24px;height:24px;margin-right:8px;border-radius:50%;object-fit:contain;flex:0 0 auto}
.embed .embed-author-name{font-size:14px;font-weight:600;color:var(--text-strong);text-decoration:none;flex:1 1 0%;min-width:0}
.embed .embed-title{grid-column:1/1;min-width:0;font-size:16px;font-weight:600;color:var(--text-strong)}
.embed .embed-title a{display:inline-block;color:var(--text-link);text-decoration:none}
.embed .embed-description{grid-column:1/1;min-width:0;font-size:14px;line-height:18px;white-space:pre-line}
.embed .embed-description blockquote,.embed .embed-field-value blockquote{max-width:100%}
.embed .embed-description li,.embed .embed-field-value li{white-space:break-spaces}
.embed .embed-fields{display:grid;grid-column:1/1;gap:8px;min-width:0}
.embed .embed-field{min-width:0;font-size:14px;line-height:18px}
.embed .embed-field-name{margin-bottom:2px;color:var(--text-strong);font-weight:600}
.embed .embed-field-value{white-space:pre-line}
.embed .embed-image{grid-column:1/3;display:flex;flex-direction:column;min-width:0;margin-top:16px;border-radius:4px}
.embed .embed-image .wrap{position:relative;max-width:400px;border-radius:3px;overflow:hidden;align-self:flex-start}
.embed .embed-image img{max-width:min(400px,100%);max-height:300px;width:auto;height:auto;border-radius:4px}
.embed .embed-thumbnail{grid-column:2/2;grid-row:1/8;margin:8px 0 0 16px;justify-self:end;flex-shrink:0}
.embed .embed-thumbnail .wrap{border-radius:3px;overflow:hidden}
.embed .embed-thumbnail img{max-width:80px;max-height:80px;width:auto;height:auto;border-radius:4px}
.embed .embed-gallery{grid-column:1/3;margin-top:16px;border-radius:4px;min-width:0}
.embed .embed-footer{display:flex;align-items:center;grid-column:1/3;min-width:0}
.embed .embed-footer-icon{width:20px;height:20px;margin-right:8px;border-radius:50%;object-fit:contain;flex:0 0 auto}
.embed .embed-footer-text{font-size:12px;font-weight:500;line-height:16px;min-width:0}
.embed .embed-footer-separator{display:inline-block;margin:0 4px}

/* ---------- media mosaic (galleries) ---------- */
.gallery{border-radius:8px;overflow:hidden}
.gallery .tile{position:relative;display:flex;border-radius:2px;overflow:hidden;background:var(--img-placeholder);align-items:center;min-width:0}
.gallery .tile img{width:100%;height:100%;object-fit:cover;border-radius:3px}
.gallery .single{display:inline-block;max-height:350px}
.gallery .single .tile{display:block;background:none}
.gallery .single img{max-width:100%;max-height:350px;width:auto;height:auto}
.gallery .section+.section{margin-top:4px}
.gallery .row1{display:flex;height:280px}
.gallery .row1 .tile{flex:1 1 0%}
.gallery .row2{display:flex;height:280px;gap:4px}
.gallery .row2 .tile{flex:1 1 0%}
.gallery .row3{display:flex;height:350px;gap:4px}
.gallery .row3 .solo{flex:2 1 0%;display:flex}
.gallery .row3 .solo .tile{flex:1 1 0%}
.gallery .row3 .duo{flex:1 1 0%;display:flex;flex-direction:column;gap:4px;min-width:0}
.gallery .row3 .duo .tile{flex:1 1 0%}
.gallery .grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
.gallery .grid3{display:grid;gap:4px}
.gallery .grid3 .tile{aspect-ratio:1/1}
.gallery .spoiler-tile{background:none}
.gallery .spoiler-tile>.spoiler-box{display:flex;flex:1 1 0%;align-self:stretch;width:auto;min-width:0}
.gallery .spoiler-tile .spoiler-content{display:flex;flex:1 1 0%;min-width:0}
.gallery .single .spoiler-tile>.spoiler-box,.gallery .single .spoiler-tile .spoiler-content{display:block}

/* ---------- spoilered media, files and containers ---------- */
.spoiler-box{position:relative;width:fit-content;max-width:100%;border-radius:8px;filter:blur(0px);background:var(--spoiler-bg);overflow:hidden;box-shadow:#00000014 .5px .5px 1px 1px}
.spoiler-box.stretch{width:auto}
.spoiler-box .spoiler-warning{position:absolute;left:50%;top:50%;z-index:1;padding:8px 12px;border-radius:20px;background:var(--spoiler-warning-bg);color:var(--spoiler-warning-fg);font-size:15px;font-weight:600;line-height:15px;letter-spacing:.5px;text-transform:uppercase;white-space:nowrap;transform:translate(-50%,-50%)}
.spoiler-box .spoiler-content>img{display:block}
.spoiler-box .spoiler-content.blur{filter:blur(44px)}
.spoiler-box .spoiler-content.hide{opacity:0}
.spoiler-box.revealed{background:var(--spoiler-revealed-bg);overflow:visible;box-shadow:none}

/* ---------- legacy components ---------- */
.components{display:flex;flex-direction:column;gap:6px}
.action-row{display:flex;flex-wrap:wrap;gap:8px}
.button{display:flex;position:relative;box-sizing:border-box;width:auto;min-width:60px;height:32px;min-height:32px;padding:3px 11px;border:1px solid;border-radius:8px;font-family:${FONT};font-size:14px;font-weight:500;line-height:18px;align-items:center;justify-content:center;user-select:none}
.button.primary{background:var(--btn-primary-bg);border-color:var(--btn-primary-border);color:var(--btn-primary-fg)}
.button.secondary{background:var(--btn-secondary-bg);border-color:var(--btn-secondary-border);color:var(--btn-secondary-fg)}
.button.success{background:var(--btn-success-bg);border-color:var(--btn-success-border);color:var(--btn-success-fg)}
.button.danger{background:var(--btn-danger-bg);border-color:var(--btn-danger-border);color:var(--btn-danger-fg)}
.button.disabled{opacity:.5}
.button .contents{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.button .contents.emoji-only{margin:0 2px}
.button .content{display:flex;align-items:center;justify-content:center;min-width:32px}
.button .label{overflow:hidden;text-overflow:ellipsis;min-width:0}
.button img.button-emoji{width:19.25px;height:19.25px;object-fit:contain;flex:0 0 auto}
.button .content img.button-emoji.with-label{margin-right:4px}
.button .launch-icon{width:16px;height:16px;margin-left:8px;flex:0 0 auto}
.select{display:grid;position:relative;box-sizing:border-box;width:400px;max-width:100%;min-height:40px;padding:8px 8px 8px 12px;border:1px solid var(--select-border);border-radius:8px;background:var(--select-bg);color:var(--select-fg);font-size:16px;font-weight:500;line-height:16px;gap:8px;grid-template-columns:1fr auto;align-items:center}
.select.disabled{opacity:.5}
.select .placeholder{color:var(--select-placeholder);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.select .value{display:flex;align-items:center;gap:8px;line-height:20px;white-space:nowrap;overflow:hidden;min-width:0}
.select .option{display:flex;align-items:center;overflow:hidden;min-width:0}
.select .option img{width:22px;height:22px;margin-right:8px;object-fit:contain;flex:0 0 auto}
.select .option-label{overflow:hidden;text-overflow:ellipsis;flex:1 1 0%;min-width:0}
.select .icons{display:flex;align-items:center;gap:4px}
.select svg{width:18px;height:18px}
.select.searchable{padding:0;gap:4px}
.select.searchable .search{display:grid;box-sizing:border-box;grid-column:1/span 2;grid-row:1;grid-template-columns:minmax(0,1fr) 0;column-gap:8px;padding:8px 42px 8px 12px;align-items:center;min-width:0}
.select.searchable .search-placeholder{color:var(--input-placeholder);font-weight:400;line-height:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.select.searchable .icons{grid-column:2;grid-row:1;margin-right:8px}
.select.searchable .icons svg{position:relative;top:-1.5px}
.select.searchable .icons svg.clear{top:0;width:16px;height:16px}
.select .tags{display:flex;flex-wrap:wrap;gap:4px;min-width:0}
.select .tag{display:flex;box-sizing:border-box;height:32px;padding:6px 8px;border-radius:3px;background:var(--select-chip-bg);color:var(--text-strong);align-items:center;line-height:20px}
.select .tag img{width:16px;height:16px;margin-right:8px;object-fit:contain;flex:0 0 auto}
.select.searchable.has-value .search{padding-right:62px}
.select.searchable .value{display:flex;gap:8px;align-items:center;min-width:0}
.select.searchable .value-icon{display:flex;width:24px;height:24px;flex:0 0 auto}
.select.searchable .value-text{color:var(--text-default);font-weight:400;line-height:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.select-avatar{display:block;border-radius:50%;object-fit:cover}
.select.searchable.multi .search{display:block;padding:0 42px 6px 6px;line-height:16px}
.select .pills-value{display:block;overflow:hidden}
.select .pills{display:inline;margin:0;padding:0;list-style:none}
.select .pill-item{display:inline-flex;margin:4px 6px 0 0;align-items:center;vertical-align:baseline}
.select .pill-btn{display:flex;margin:0;padding:0;border:0;border-radius:8px;background:none;color:inherit;font:inherit;line-height:18px;align-items:center;justify-content:center}
.select .pill{display:grid;box-sizing:border-box;height:30px;padding:4px 8px;border:1px solid var(--btn-secondary-border);border-radius:4px;background:var(--select-chip-bg);color:var(--text-strong);font-size:14px;font-weight:500;line-height:20px;grid-template-areas:"prefix content remove";grid-template-rows:20px;align-items:center;white-space:nowrap}
.select .pill-name{grid-area:content}
.select .pill-prefix{grid-area:prefix;display:block;width:16px;height:16px;margin-right:8px;line-height:20px}
.select .pill-icon{display:flex;width:16px;height:16px}
.select .pill-icon svg{width:16px;height:16px}
.select.searchable .value-icon svg{width:24px;height:24px}
.select .pill-remove{grid-area:remove;width:16px;height:16px;margin-left:8px;color:var(--select-placeholder)}
.select .pills-input{display:inline-block;box-sizing:border-box;width:56.0625px;height:32px;margin:4px 0 0 4px;padding:0;border:0;background:none;font-family:inherit;font-size:16px;font-weight:400;line-height:normal;opacity:0;vertical-align:baseline}

/* ---------- components v2 ---------- */
.v2{display:flex;flex-direction:column;gap:8px;width:fit-content;max-width:min(600px,100%);align-items:stretch}
.sizer{height:0;max-width:100%}
.v2-container{display:flex;position:relative;flex-direction:column;gap:8px;padding:16px;border:1px solid var(--container-border);border-radius:8px;background:var(--container-bg);overflow:hidden}
.v2-container.accent::before{content:"";position:absolute;top:0;left:0;bottom:0;width:4px;background:var(--accent)}
.v2-text{font-size:16px;line-height:22px;color:var(--text-default);white-space:break-spaces;overflow-wrap:anywhere;min-width:0}
.v2-container .v2-text{font-size:14px;line-height:19.25px}
.v2-text h1:first-child,.v2-text h2:first-child,.v2-text h3:first-child{margin-top:0}
.v2-text h1:not(:has(+ *)),.v2-text h2:not(:has(+ *)),.v2-text h3:not(:has(+ *)){margin-bottom:0}
.v2-section{display:flex;flex-direction:column;gap:4px;min-width:0}
.v2-section-body{display:flow-root;position:relative}
.v2-accessory{float:right;margin:0 0 0 12px}
.v2-accessory.button-accessory{margin-bottom:4px}
.v2-text-children>*+*{margin-top:4px}
.v2-thumbnail{--thumb:85px;display:flex;max-width:var(--thumb);max-height:var(--thumb);border-radius:8px;overflow:hidden}
.v2-thumbnail.medium{--thumb:60px}
.v2-thumbnail.small{--thumb:40px}
@container chat (max-width:576px){.v2-thumbnail.large.responsive{--thumb:60px}.v2-thumbnail.medium.responsive{--thumb:40px}}
.v2-thumbnail img{max-width:var(--thumb);max-height:var(--thumb);width:auto;height:auto;object-fit:cover}
.v2-thumbnail.square img{width:var(--thumb);height:var(--thumb)}
.overflow-menu{display:flex}
.button.overflow{width:32px;min-width:32px;padding:0}
.button.overflow .content{min-width:0}
.button .overflow-icon{display:block;width:16px;height:16px}
.overflow-popout{position:absolute;z-index:1;box-sizing:border-box;width:max-content;min-width:144px;max-width:320px;border:1px solid var(--container-border);border-radius:8px;background:var(--menu-bg);box-shadow:0 12px 24px 0 hsl(0 0% 0% / .24)}
.menu-scroller{padding:8px}
.menu-group-label{padding:8px;color:var(--header-secondary);font-size:14px;font-weight:500;line-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.menu-item{display:flex;padding:8px;border-radius:2px;color:var(--text-strong);font-size:14px;font-weight:500;line-height:18px;align-items:center}
.menu-item.danger{color:var(--text-danger)}
.menu-item.disabled{opacity:.5}
.menu-item-text{flex:1 1 auto;min-width:0}
.menu-item-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.menu-item-desc{margin-top:2px;color:var(--header-secondary);font-size:12px;font-weight:400;line-height:16px}
.menu-icon{display:flex;width:20px;height:20px;color:var(--text-muted);flex:0 0 auto}
.menu-icon.left{margin-right:8px}
.menu-icon.right{margin-left:8px}
.menu-icon img{width:20px;height:20px;object-fit:contain}
.menu-separator{margin:8px 0;border-bottom:1px solid var(--container-border)}
.v2-collapsible{display:flex;flex-direction:column}
.v2-collapsible.standalone{padding:16px;border:1px solid var(--container-border);border-radius:8px;background:var(--container-bg)}
.v2-collapsible>.sizer{max-width:100%}
.collapsible-item:has(+ .collapsible-item){padding-bottom:8px;border-bottom:1px solid var(--container-border)}
.collapsible-item+.collapsible-item{padding-top:8px}
.collapsible-header{display:flex;align-items:center;gap:8px}
.collapsible-text{flex:1 1 auto;min-width:0}
.collapsible-label{color:var(--text-default);font-size:14px;font-weight:500;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.collapsible-desc{color:var(--header-secondary);font-size:12px;line-height:16px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.collapsible-chevron{display:flex;color:var(--text-strong);flex:0 0 auto}
.collapsible-chevron svg{width:18px;height:18px;transform:rotate(-90deg)}
.collapsible-item.expanded .collapsible-chevron svg{transform:none}
.collapsible-body{display:flex;box-sizing:border-box;flex-direction:column;gap:8px;padding-top:8px;overflow:hidden}
.v2-separator.large{margin:8px 0}
.v2-separator.divider{border-bottom:1px solid var(--divider)}
.file-card{display:flex;box-sizing:border-box;width:432px;max-width:100%;padding:16px;border:1px solid var(--embed-border);border-radius:8px;background:var(--embed-bg);align-items:center;box-shadow:0 1px 4px 0 #00000024}
.file-card .file-icon{width:30px;height:40px;margin-right:8px;flex:0 0 auto}
.file-card .file-inner{flex:1 1 0%;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.file-card .file-name{color:var(--text-link);font-size:16px;line-height:20px;overflow:hidden;text-overflow:ellipsis}
.file-card .file-size{color:var(--header-secondary);font-size:12px;line-height:16px}
.attachment-files{display:flex;flex-direction:column;margin-top:8px;gap:8px}
.text-preview{display:grid;width:fit-content;min-width:302px;max-width:min(960px,100%)}
.text-preview .text{box-sizing:border-box;min-height:118px;max-height:126px;padding-right:8px;border:1px solid var(--embed-border);border-radius:8px 8px 0 0;background:var(--bg-chat);overflow:hidden}
.text-preview pre{margin:0;border-radius:4px 4px 0 0;font-family:${MONO};line-height:16px;white-space:pre}
.text-preview code{display:block;min-height:100px;margin:8px 8px 0;padding:8px;border-radius:4px;color:var(--codeblock-fg);font-family:${MONO};font-size:14px;line-height:16px;white-space:pre-wrap;overflow:hidden}
.text-preview .footer{display:flex;box-sizing:border-box;padding:12px;border:1px solid var(--embed-border);border-top:0;border-radius:0 0 8px 8px;background:var(--embed-bg);color:var(--text-default);font-size:14px;line-height:14px;align-items:center}
.text-preview .name-section{min-width:0;overflow:hidden}
.text-preview .file-name{line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.text-preview .file-size{color:var(--text-muted);font-size:12px;line-height:16px}
.text-preview .gap{flex:200 0 auto;min-width:16px}
.text-preview .footer svg{width:18px;height:18px;color:var(--text-muted);flex:0 0 auto}
.text-preview .footer svg+svg{margin-left:16px}
.text-preview .footer svg:last-child{margin-right:4px}

/* ---------- reactions ---------- */
.reactions{display:flex;flex-wrap:wrap;align-items:center;margin:0 0 -8px;padding:2px 0 6px}
.reaction{box-sizing:border-box;margin:0 4px 4px 0;border:1px solid transparent;border-radius:8px;background:var(--btn-secondary-bg);flex:0 0 auto}
.reaction.me{border-color:var(--btn-primary-bg);background:#5865f226}
.reaction-inner{display:flex;position:relative;padding:2px 6px;align-items:center}
.reaction-inner img{width:20px;height:20px;margin:2px 0;object-fit:contain}
.reaction-count{min-width:12px;margin-left:6px;color:var(--text-muted);font-size:16px;font-weight:600;line-height:16px}
.reaction.me .reaction-count{color:var(--mention-fg)}
.add-reaction{box-sizing:border-box;margin:0 4px 4px 0;padding:5px 7px;border:1px solid transparent;border-radius:8px;background:var(--btn-secondary-bg);color:var(--text-muted)}
.add-reaction svg{display:block;width:18px;height:18px}
`;

/**
 * Modals. Measured from the Discord web client with test/fixtures/modals; sizes are of a modal
 * that does not scroll (the renderer always shows the whole modal).
 */
export const MODAL_CSS = /* css */ `
.modal-stage{display:inline-block;padding:40px;background:linear-gradient(var(--modal-scrim),var(--modal-scrim)),linear-gradient(var(--bg-overlay),var(--bg-overlay)),var(--bg-gradient),var(--bg-chat)}
.modal-stage.bare{padding:0;background:transparent}
.modal{box-sizing:border-box;width:480px;border:1px solid var(--embed-border);border-radius:12px;background:var(--modal-bg);color:var(--text-default);box-shadow:0 12px 24px 0 hsl(0 0% 0% / .24);overflow:hidden}
.modal-stage.bare .modal{box-shadow:none}
.m-scroller{padding:8px 0 16px}
.m-header{padding:16px 24px 8px}
.m-head{display:flex}
.m-lead{display:flex;margin:-16px 0 0 -16px;padding-right:12px;align-items:flex-end;flex:0 0 auto}
.m-app-icon{width:24px;height:24px;margin:0 0 3px 16px;border-radius:50%;object-fit:cover}
.m-main{flex:1 1 auto;min-width:0}
.m-title{margin:0;color:var(--text-strong);font-size:24px;font-weight:600;line-height:32px;overflow-wrap:break-word}
.m-trail{margin:-16px -16px 0 0;padding-left:12px;flex:0 0 auto}
.m-close{display:flex;box-sizing:border-box;width:40px;height:40px;border:1px solid transparent;border-radius:8px;color:var(--modal-close);align-items:center;justify-content:center}
.m-close svg{display:block;width:20px;height:20px}
.m-spacer-top{height:16px}
.m-body{padding:0 24px}
.m-spacer-bottom{height:8px}
.m-warning{display:flex;box-sizing:border-box;margin-bottom:16px;padding:12px;border:1px solid var(--warning-border);border-radius:8px;background:var(--mentioned-bg);color:var(--text-strong);font-size:14px;line-height:18px;gap:8px}
.m-warning-icon{display:flex;width:16px;height:18px;color:var(--mentioned-bar);align-items:center;flex:0 0 auto}
.m-warning-icon svg{display:block;width:16px;height:16px}
.m-warning strong{font-weight:600}
.m-components{display:flex;flex-direction:column;gap:24px}
.m-text h1:first-child,.m-text h2:first-child{margin-top:0}
.m-field.padded{padding-top:4px}
.m-label{margin:0 0 8px;color:var(--text-strong);font-size:16px;font-weight:500;line-height:20px}
.m-label.error{color:var(--text-danger)}
.m-required{padding-left:4px;color:var(--text-danger)}
.m-error{font-size:12px;font-style:italic}
.m-error-sep{padding:0 4px}
.m-description{margin:0 0 8px;color:var(--text-default);font-size:14px;font-weight:400;line-height:20px}
.m-input-wrap{box-sizing:border-box;border:1px solid var(--select-border);border-radius:8px;background:var(--select-bg)}
.m-input{display:block;box-sizing:border-box;width:100%;height:38px;margin:0;padding:1px 12px;border:0;background:none;color:var(--text-default);font-family:inherit;font-size:16px;font-weight:400;line-height:normal;outline:none}
.m-textarea{display:block;box-sizing:content-box;width:calc(100% - 20px);height:64px;margin:0;padding:12px 10px;border:0;background:none;color:var(--text-default);font-family:inherit;font-size:16px;font-weight:400;line-height:normal;resize:none;overflow:hidden;outline:none}
.m-input::placeholder,.m-textarea::placeholder{color:var(--input-placeholder);opacity:1}
.modal .select{width:auto;max-width:none}
.m-color{display:flex;box-sizing:border-box;height:40px;border:1px solid var(--select-border);border-radius:8px;background:var(--select-bg);align-items:stretch}
.m-color-trigger{display:flex;padding:0 4px 0 12px;gap:8px;align-items:center;flex:1 1 auto;min-width:0}
.m-swatch{display:block;width:20px;height:20px;border-radius:4px;box-shadow:inset 0 0 0 1px var(--container-border);flex:0 0 auto}
.m-swatch.empty{box-shadow:inset 0 0 0 1.5px var(--header-secondary);background:linear-gradient(135deg,transparent calc(50% - 1px),var(--header-secondary) calc(50% - 1px),var(--header-secondary) calc(50% + 1px),transparent calc(50% + 1px))}
.m-color-value{color:var(--text-default);font-size:16px;font-weight:400;line-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;min-width:0}
.m-color-value.placeholder{color:var(--select-placeholder)}
.m-color-clear{display:flex;width:24px;padding:0 4px;box-sizing:border-box;color:var(--select-placeholder);align-items:center;justify-content:center;flex:0 0 auto}
.m-color-chevron{display:flex;width:36px;padding-right:4px;box-sizing:border-box;color:var(--text-strong);align-items:center;justify-content:center;flex:0 0 auto}
.m-color-chevron svg{width:20px;height:20px}
.select .pills-placeholder{display:inline-block;height:32px;margin:4px 0 0 4px;color:var(--input-placeholder);font-weight:400;line-height:32px;vertical-align:top}
.m-group{display:flex;flex-direction:column;gap:16px;padding:8px 0 4px}
.m-option{position:relative;padding-left:32px;border-radius:8px;color:var(--text-default);font-size:16px;font-weight:400;line-height:20px}
.m-option.check .m-option-label{color:var(--text-strong)}
.m-option-desc{margin-top:4px;color:var(--text-muted);font-size:14px;line-height:18px}
.m-radio{position:absolute;left:0;top:0;width:20px;height:20px}
.m-radio .base{fill:var(--radio-off-bg);stroke:var(--control-border);stroke-width:2px}
.m-radio .fill,.m-radio .dot{fill:none}
.m-option.on .m-radio .base,.m-option.on .m-radio .fill{fill:var(--btn-primary-bg);stroke:var(--control-on-border);stroke-width:2px}
.m-option.on .m-radio .dot{fill:#ffffff}
.m-check{position:absolute;left:0;top:0;box-sizing:border-box;width:20px;height:20px;border:1px solid var(--control-border);border-radius:4px;background:var(--checkbox-off-bg)}
.m-option.on .m-check{border-color:var(--control-on-border);background:var(--btn-primary-bg)}
.m-check svg{position:absolute;left:0;top:0;display:block;color:#ffffff}
.m-upload{box-sizing:border-box;border:1px solid var(--select-border);border-radius:8px;background:var(--select-bg)}
.m-upload-main{display:flex;flex-direction:column;margin:24px 12px;gap:8px;align-items:center;text-align:center}
.m-upload-main svg{display:block;color:var(--text-strong)}
.m-upload-text{color:var(--header-secondary);font-size:16px;line-height:20px}
.m-upload-text .m-link{color:var(--text-link)}
.m-upload-hint{color:var(--header-secondary);font-size:12px;line-height:16px}
.m-footer{display:flex;padding:16px 24px 8px;gap:8px}
.m-btn{display:flex;box-sizing:border-box;height:40px;padding:0 15px;border:1px solid;border-radius:8px;font-size:16px;font-weight:500;line-height:20px;align-items:center;justify-content:center;flex:1 1 0%}
.m-btn.secondary{border-color:var(--btn-secondary-border);background:var(--btn-secondary-bg);color:var(--btn-secondary-fg)}
.m-btn.primary{border-color:var(--btn-primary-border);background:var(--btn-primary-bg);color:var(--btn-primary-fg)}
`;
