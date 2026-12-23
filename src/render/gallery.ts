/**
 * Discord's media mosaic layouts (Components V2 media galleries, merged embed
 * images, image attachments). Measured layouts by item count:
 *   1: single image, natural aspect, max 350px tall
 *   2: two square tiles, at most 280px tall (273px at 550px)   3: one large + two stacked, 350px tall
 *   4: 2x2 grid                       5: 2 (280px) + row of 3 squares
 *   6: 3x2 squares                    7: 1 (280px) + 3x2 squares
 *   8: 2 (280px) + 3x2 squares        9: 3x3 squares        10: 1 (280px) + 3x3
 * Square sizes are floor((width - 8) / 3), applied by the in-page layout script.
 */
import { esc } from "./util.js";
import { spoilerBox } from "./spoiler.js";

export interface GalleryItem {
  url: string;
  description?: string | null;
  spoiler?: boolean;
}

/** maxWidth: 600 for Components V2, 550 for embeds and attachments. revealed: show spoilered items. */
export function renderGallery(items: GalleryItem[], maxWidth: number, revealed = false): string {
  const tile = (item: GalleryItem): string => {
    const img = `<img src="${esc(item.url)}" alt="${esc(item.description ?? "Image")}">`;
    return item.spoiler ? `<div class="tile spoiler-tile">${spoilerBox(img, revealed)}</div>` : `<div class="tile">${img}</div>`;
  };
  const section = (cls: string, its: GalleryItem[]): string => `<div class="section ${cls}">${its.map(tile).join("")}</div>`;
  const n = Math.min(items.length, 10);
  const it = items.slice(0, n);
  const ar2 = (((maxWidth - 4) / 2) / 173).toFixed(5);
  let body: string;
  switch (n) {
    case 0:
      return "";
    case 1:
      body = `<div class="single">${tile(it[0])}</div>`;
      break;
    case 2:
      body = section("row2", it);
      break;
    case 3:
      body = `<div class="section row3"><div class="solo">${tile(it[0])}</div><div class="duo">${tile(it[1])}${tile(it[2])}</div></div>`;
      break;
    case 4:
      body = `<div class="section grid2">${it.map((i) => tile(i).replace('class="tile', `style="aspect-ratio:${ar2}" class="tile`)).join("")}</div>`;
      break;
    default: {
      const lead = n % 3; // 5 -> 2, 7 -> 1, 8 -> 2, 10 -> 1, 6/9 -> 0
      const head = lead === 1 ? section("row1", it.slice(0, 1)) : lead === 2 ? section("row2", it.slice(0, 2)) : "";
      body = head + section("grid3", it.slice(lead));
    }
  }
  // From 2 items up the gallery asks for its full width; a single image is as wide as the image.
  const sizer = n >= 2 ? `<div class="sizer" style="width:${maxWidth}px"></div>` : "";
  return `<div class="gallery" data-count="${n}" style="max-width:${maxWidth}px">${body}${sizer}</div>`;
}

/** In-page script: sizes square grids the way Discord does (integer pixel squares). */
export const GALLERY_LAYOUT_SCRIPT = `
for (const g of document.querySelectorAll('.gallery')) {
  const single = g.querySelector('.single img');
  if (single && single.naturalWidth) {
    // Discord fits the image into the gallery's maximum size in whole pixels, then scales that down
    // when there is less room (566x318.85 for a 640x360 image in a container, from 600x338).
    const k = Math.min(1, parseFloat(g.style.maxWidth) / single.naturalWidth, 350 / single.naturalHeight);
    const w = Math.round(single.naturalWidth * k), h = Math.round(single.naturalHeight * k);
    const room = single.getBoundingClientRect().width;
    const shown = room + 0.5 >= w ? w : room;
    single.style.width = shown + 'px';
    single.style.height = (shown * h) / w + 'px';
  }
  // Two items: square tiles, at most 280px tall (273px in a 550px attachment gallery).
  const pair = g.dataset.count === '2' && g.querySelector('.row2');
  if (pair) pair.style.height = Math.min(280, pair.querySelector('.tile').getBoundingClientRect().width) + 'px';
  const grid = g.querySelector('.grid3');
  if (!grid) continue;
  const w = g.getBoundingClientRect().width;
  const s = Math.floor((w - 8) / 3);
  grid.style.gridTemplateColumns = 'repeat(3, ' + s + 'px)';
  // Discord narrows the whole gallery to the square grid from 6 items up.
  if (Number(g.dataset.count) >= 6) g.style.width = (3 * s + 8) + 'px';
}`;
