export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Converts a Discord integer colour or a CSS colour string to CSS. */
export function cssColor(c: string | number | null | undefined): string | undefined {
  if (c === null || c === undefined) return undefined;
  if (typeof c === "number") return "#" + (c & 0xffffff).toString(16).padStart(6, "0");
  return c;
}

/** "#rrggbb" plus alpha (0-1) as rgba(). Returns undefined for non-hex colours. */
export function withAlpha(hex: string, alpha: number): string | undefined {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return undefined;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function defaultAvatarUrl(id?: string): string {
  let index = 0;
  if (id && /^\d+$/.test(id)) index = Number((BigInt(id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

export interface FormatOptions {
  locale: string;
  timeZone: string;
  /** "Now", for relative timestamps and Today/Yesterday labels. */
  now: Date;
}

const TIME = Symbol("time");
type Opts = Intl.DateTimeFormatOptions | typeof TIME;

function is12h(locale: string): boolean {
  const hc = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
  return hc === "h11" || hc === "h12";
}

function fmt(date: Date, o: FormatOptions, opts: Opts, extra: Intl.DateTimeFormatOptions = {}): string {
  // Discord pads hours in 24-hour locales ("05:46") but not in 12-hour ones ("5:46 AM").
  const resolved: Intl.DateTimeFormatOptions =
    opts === TIME ? { hour: is12h(o.locale) ? "numeric" : "2-digit", minute: "2-digit", ...extra } : opts;
  return new Intl.DateTimeFormat(o.locale, { timeZone: o.timeZone, ...resolved }).format(date);
}
const DATE_LONG: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" };

/** Formats a <t:unix:style> markdown timestamp the way the Discord client does. */
export function formatMarkdownTimestamp(date: Date, style: string, o: FormatOptions): string {
  switch (style) {
    case "t":
      return fmt(date, o, TIME);
    case "T":
      return fmt(date, o, TIME, { second: "2-digit" });
    case "d":
      return fmt(date, o, { day: "2-digit", month: "2-digit", year: "numeric" });
    case "D":
      return fmt(date, o, DATE_LONG);
    case "F":
      return `${fmt(date, o, { weekday: "long" })}, ${fmt(date, o, DATE_LONG)} at ${fmt(date, o, TIME)}`;
    case "R":
      return relative(date, o);
    case "f":
    default:
      return `${fmt(date, o, DATE_LONG)} at ${fmt(date, o, TIME)}`;
  }
}

function relative(date: Date, o: FormatOptions): string {
  const rtf = new Intl.RelativeTimeFormat(o.locale, { numeric: "always" });
  const diff = (date.getTime() - o.now.getTime()) / 1000;
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1],
  ];
  for (const [unit, secs] of units) {
    if (abs >= secs || unit === "second") return rtf.format(Math.round(diff / secs), unit);
  }
  return "";
}

/** Short date + time, as used in embed footers: "06/12/2025, 05:46". */
export function formatShortDateTime(date: Date, o: FormatOptions): string {
  return `${fmt(date, o, { day: "2-digit", month: "2-digit", year: "numeric" })}, ${fmt(date, o, TIME)}`;
}

function dayKey(date: Date, o: FormatOptions): string {
  return fmt(date, o, { year: "numeric", month: "2-digit", day: "2-digit" });
}

/** Message header timestamp: "00:03" today, "Yesterday at 00:03", else "06/12/2025, 05:46". */
export function formatHeaderTimestamp(date: Date, o: FormatOptions): string {
  const today = dayKey(o.now, o);
  const yesterday = dayKey(new Date(o.now.getTime() - 86400000), o);
  const key = dayKey(date, o);
  if (key === today) return fmt(date, o, TIME);
  if (key === yesterday) return `Yesterday at ${fmt(date, o, TIME)}`;
  return formatShortDateTime(date, o);
}

export function formatFullTimestamp(date: Date, o: FormatOptions): string {
  return formatMarkdownTimestamp(date, "F", o);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} bytes`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(2)} ${units[i]}`;
}
