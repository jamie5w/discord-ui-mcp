/**
 * Discord API payload shapes, as accepted by the renderer.
 * These mirror the Discord API (v10) closely so that tools can pass the exact
 * JSON they would send to Discord. Unknown fields are ignored.
 */

export const MessageFlags = {
  SuppressEmbeds: 1 << 2,
  Ephemeral: 1 << 6,
  IsComponentsV2: 1 << 15,
} as const;

export const AttachmentFlags = {
  IsSpoiler: 1 << 3,
} as const;

export const ComponentType = {
  ActionRow: 1,
  Button: 2,
  StringSelect: 3,
  TextInput: 4,
  UserSelect: 5,
  RoleSelect: 6,
  MentionableSelect: 7,
  ChannelSelect: 8,
  Section: 9,
  TextDisplay: 10,
  Thumbnail: 11,
  MediaGallery: 12,
  File: 13,
  Separator: 14,
  Container: 17,
  Label: 18,
  FileUpload: 19,
  RadioGroup: 21,
  CheckboxGroup: 22,
  Checkbox: 23,
  Collapsible: 24,
  OverflowMenu: 25,
  MenuActionItem: 26,
  ColorPicker: 28,
} as const;

export const ButtonStyle = { Primary: 1, Secondary: 2, Success: 3, Danger: 4, Link: 5, Premium: 6 } as const;

export const MenuActionItemStyle = { Default: 1, Danger: 2, Link: 3 } as const;

/** Thumbnail sizes. The responsive ones shrink a step when the message has less room. */
export const ThumbnailSize = { LargeResponsive: 0, Large: 1, MediumResponsive: 2, Medium: 3, Small: 4 } as const;

export interface PartialEmoji {
  id?: string | null;
  name?: string | null;
  animated?: boolean;
}

export interface UnfurledMedia {
  url: string;
  width?: number | null;
  height?: number | null;
  content_type?: string;
}

export interface Component {
  type: number;
  id?: number;
  // action row / container / section
  components?: Component[];
  // button
  style?: number;
  label?: string;
  emoji?: PartialEmoji;
  custom_id?: string;
  url?: string;
  sku_id?: string;
  disabled?: boolean;
  // selects
  placeholder?: string;
  options?: SelectOption[];
  min_values?: number;
  max_values?: number;
  default_values?: { id: string; type: "user" | "role" | "channel" }[];
  channel_types?: number[];
  // text display
  content?: string;
  // section
  accessory?: Component;
  // thumbnail / file
  media?: UnfurledMedia;
  file?: UnfurledMedia;
  description?: string | null;
  spoiler?: boolean;
  // media gallery (media items) / collapsible (collapsible items)
  items?: (Partial<MediaGalleryItem> & Partial<CollapsibleItem>)[];
  // thumbnail
  size?: number | null;
  // overflow menu
  groups?: OverflowMenuGroup[];
  /** Display only (not part of the Discord API): draw the overflow menu opened. */
  open?: boolean;
  // separator
  divider?: boolean;
  spacing?: number;
  // container
  accent_color?: number | null;
  // label (modal)
  component?: Component;
  // text input (modal)
  value?: string;
  required?: boolean;
  min_length?: number;
  max_length?: number;
  // file upload (modal)
  file_types?: string[];
  // checkbox (modal): boolean; color picker (modal): RGB integer
  default?: boolean | number;
  [key: string]: unknown;
}

export interface MediaGalleryItem {
  media: UnfurledMedia;
  description?: string | null;
  spoiler?: boolean;
}

/** One expandable item of a Collapsible (type 24). */
export interface CollapsibleItem {
  label: string;
  description?: string | null;
  expanded?: boolean;
  components: Component[];
}

/** A group of Menu Action Items (type 26) in an Overflow Menu (type 25). */
export interface OverflowMenuGroup {
  label?: string | null;
  components: Component[];
}

/** A modal, as in the data of a MODAL (type 9) interaction response. */
export interface ModalPayload {
  custom_id: string;
  title: string;
  components: Component[];
  [key: string]: unknown;
}

export interface SelectOption {
  label: string;
  value: string;
  description?: string;
  emoji?: PartialEmoji;
  default?: boolean;
}

export interface EmbedMedia {
  url: string;
  width?: number;
  height?: number;
}

export interface Embed {
  type?: string;
  title?: string;
  url?: string;
  description?: string;
  color?: number | null;
  timestamp?: string;
  author?: { name: string; url?: string; icon_url?: string };
  footer?: { text: string; icon_url?: string };
  fields?: { name: string; value: string; inline?: boolean }[];
  thumbnail?: EmbedMedia;
  image?: EmbedMedia;
  video?: EmbedMedia;
  provider?: { name?: string; url?: string };
}

export interface Attachment {
  id?: string;
  filename: string;
  url?: string;
  size?: number;
  content_type?: string;
  width?: number;
  height?: number;
  description?: string;
  /** Attachment flags; IS_SPOILER (1 << 3) marks a spoiler. */
  flags?: number;
  /** Upload field: marks the attachment as a spoiler (sets IS_SPOILER). */
  is_spoiler?: boolean;
  /** Not part of the Discord API: text content for the preview Discord shows for text files. */
  text?: string;
}

export interface Reaction {
  emoji: PartialEmoji;
  count: number;
  me?: boolean;
}

export interface MessagePayload {
  content?: string;
  embeds?: Embed[];
  components?: Component[];
  attachments?: Attachment[];
  flags?: number;
  reactions?: Reaction[];
  [key: string]: unknown;
}

export interface Author {
  /** Display name (global_name / nickname). */
  name: string;
  /** Avatar image URL. Defaults to one of Discord's default avatars. */
  avatar_url?: string;
  /** User ID, used to pick the default avatar when avatar_url is not given. */
  id?: string;
  /** Show the APP tag (bots and applications). Default true. */
  bot?: boolean;
  /** Name colour, e.g. a role colour (hex string or integer). */
  color?: string | number;
}

export interface MentionContext {
  users?: Record<string, { name: string; color?: string | number; avatar_url?: string }>;
  roles?: Record<string, { name: string; color?: string | number }>;
  channels?: Record<string, { name: string }>;
  /** Custom emoji image overrides by emoji ID. */
  emojis?: Record<string, string>;
  /** Maps attachment://filename to a real URL or path. */
  attachments?: Record<string, string>;
}

export interface RenderMessageInput {
  message: MessagePayload;
  author?: Author;
  /** ISO timestamp the message was sent at. Defaults to "now". */
  timestamp?: string;
  /** Render as a continuation of the previous message (no avatar/header). */
  grouped?: boolean;
  edited?: boolean;
  /**
   * The viewer is mentioned (directly, by @everyone/@here, or through a role they have), so
   * Discord highlights the message.
   */
  mentioned?: boolean;
  /** The slash command this message responds to: shows the "user used /command" line above it. */
  interaction?: InteractionInfo;
}

export interface InteractionInfo {
  /** Command name without the slash, e.g. "ping" or "config set". */
  name: string;
  /** Who used the command. */
  user?: Author;
}
