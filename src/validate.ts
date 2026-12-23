/**
 * Checks a message payload against Discord's API limits, so tools learn what
 * Discord would reject before sending it. Errors are things Discord rejects;
 * warnings are things that are allowed but probably not intended.
 */
import { ComponentType, ButtonStyle, MenuActionItemStyle, MessageFlags, type Component, type MessagePayload, type ModalPayload, type Embed } from "./types.js";

export interface Issue {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Issue[];
  warnings: Issue[];
}

const SELECT_TYPES = new Set<number>([
  ComponentType.StringSelect,
  ComponentType.UserSelect,
  ComponentType.RoleSelect,
  ComponentType.MentionableSelect,
  ComponentType.ChannelSelect,
]);

const V2_TOP_LEVEL = new Set<number>([
  ComponentType.ActionRow,
  ComponentType.Section,
  ComponentType.TextDisplay,
  ComponentType.MediaGallery,
  ComponentType.File,
  ComponentType.Separator,
  ComponentType.Container,
  ComponentType.Collapsible,
]);

const V2_IN_CONTAINER = new Set<number>([
  ComponentType.ActionRow,
  ComponentType.Section,
  ComponentType.TextDisplay,
  ComponentType.MediaGallery,
  ComponentType.File,
  ComponentType.Separator,
  ComponentType.Collapsible,
]);

const V2_IN_COLLAPSIBLE = new Set<number>([
  ComponentType.ActionRow,
  ComponentType.Section,
  ComponentType.TextDisplay,
  ComponentType.MediaGallery,
  ComponentType.File,
  ComponentType.Separator,
]);

/** Checks shared by select menus in messages and modals. */
function selectIssues(c: Component, p: string, err: (path: string, message: string) => void): void {
  if (!c.custom_id) err(`${p}.custom_id`, "Select menus need a custom_id.");
  if (len(c.custom_id) > 100) err(`${p}.custom_id`, "custom_id is longer than 100 characters.");
  if (len(c.placeholder) > 150) err(`${p}.placeholder`, "placeholder is longer than 150 characters.");
  const min = c.min_values ?? 1;
  const max = c.max_values ?? 1;
  if (min < 0 || min > 25) err(`${p}.min_values`, "min_values must be 0-25.");
  if (max < 1 || max > 25) err(`${p}.max_values`, "max_values must be 1-25.");
  if (min > max) err(p, "min_values cannot be greater than max_values.");
  if (c.type === ComponentType.StringSelect) {
    const opts = c.options ?? [];
    if (opts.length < 1 || opts.length > 25) err(`${p}.options`, `String selects need 1-25 options (got ${opts.length}).`);
    if (max > opts.length && opts.length) err(`${p}.max_values`, "max_values cannot exceed the number of options.");
    const values = new Set<string>();
    opts.forEach((o, i) => {
      if (!o.label || len(o.label) > 100) err(`${p}.options[${i}].label`, "Option label must be 1-100 characters.");
      if (!o.value || len(o.value) > 100) err(`${p}.options[${i}].value`, "Option value must be 1-100 characters.");
      if (len(o.description) > 100) err(`${p}.options[${i}].description`, "Option description is longer than 100 characters.");
      if (values.has(o.value)) err(`${p}.options[${i}].value`, `Duplicate option value "${o.value}".`);
      values.add(o.value);
    });
    const defaults = opts.filter((o) => o.default).length;
    if (defaults > max) err(`${p}.options`, "More options are marked default than max_values allows.");
  } else if (c.options) {
    err(`${p}.options`, "Only string selects (type 3) have options.");
  }
}

/** Counts a component's id. Discord treats 0 as unset and fills it in. */
function countComponentId(counts: Map<number, number>, c: Component): void {
  if (typeof c.id === "number" && c.id !== 0) counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
}

const len = (s: unknown) => (typeof s === "string" ? [...s].length : 0);

export function validateMessage(msg: MessagePayload): ValidationResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });
  const warn = (path: string, message: string) => warnings.push({ path, message });

  const flags = msg.flags ?? 0;
  const isV2 = (flags & MessageFlags.IsComponentsV2) !== 0;

  if (isV2) {
    if (msg.content) err("content", "content cannot be used with the IS_COMPONENTS_V2 flag; use a Text Display component.");
    if (msg.embeds?.length) err("embeds", "embeds cannot be used with the IS_COMPONENTS_V2 flag.");
    if ((msg as { poll?: unknown }).poll) err("poll", "polls cannot be used with the IS_COMPONENTS_V2 flag.");
  } else {
    if (len(msg.content) > 2000) err("content", `content is ${len(msg.content)} characters; the limit is 2000.`);
    const hasAnything = !!msg.content || !!msg.embeds?.length || !!msg.components?.length || !!msg.attachments?.length;
    if (!hasAnything) err("", "A message needs content, embeds, components or attachments.");
  }

  // ----- embeds
  if (msg.embeds) {
    if (msg.embeds.length > 10) err("embeds", `${msg.embeds.length} embeds; the limit is 10.`);
    let total = 0;
    msg.embeds.forEach((e: Embed, i) => {
      const p = `embeds[${i}]`;
      const check = (field: string, value: unknown, max: number) => {
        const n = len(value);
        total += n;
        if (n > max) err(`${p}.${field}`, `${field} is ${n} characters; the limit is ${max}.`);
      };
      check("title", e.title, 256);
      check("description", e.description, 4096);
      check("author.name", e.author?.name, 256);
      check("footer.text", e.footer?.text, 2048);
      if (e.fields) {
        if (e.fields.length > 25) err(`${p}.fields`, `${e.fields.length} fields; the limit is 25.`);
        e.fields.forEach((f, j) => {
          check(`fields[${j}].name`, f.name, 256);
          check(`fields[${j}].value`, f.value, 1024);
          if (!f.name) err(`${p}.fields[${j}].name`, "Field name is required and cannot be empty.");
          if (!f.value) err(`${p}.fields[${j}].value`, "Field value is required and cannot be empty.");
        });
      }
      if (e.color !== undefined && e.color !== null && (e.color < 0 || e.color > 0xffffff)) err(`${p}.color`, "color must be between 0 and 16777215.");
      if (e.timestamp && Number.isNaN(Date.parse(e.timestamp))) err(`${p}.timestamp`, "timestamp must be an ISO 8601 date.");
      const empty = !e.title && !e.description && !e.fields?.length && !e.image && !e.thumbnail && !e.author && !e.footer;
      if (empty) warn(p, "Embed has no visible content.");
    });
    if (total > 6000) err("embeds", `Embeds contain ${total} characters in total; the limit is 6000.`);
  }

  // ----- components
  const comps = msg.components ?? [];
  let count = 0;
  let textChars = 0;

  const checkButton = (c: Component, p: string) => {
    if (c.style === undefined || c.style < 1 || c.style > 6) err(`${p}.style`, "Button style must be 1-6.");
    if (len(c.label) > 80) err(`${p}.label`, `label is ${len(c.label)} characters; the limit is 80.`);
    if (c.style === ButtonStyle.Link) {
      if (!c.url) err(`${p}.url`, "Link buttons need a url.");
      if (c.custom_id) err(`${p}.custom_id`, "Link buttons cannot have a custom_id.");
      if (c.url && len(c.url) > 512) err(`${p}.url`, "url is longer than 512 characters.");
    } else if (c.style === ButtonStyle.Premium) {
      if (!c.sku_id) err(`${p}.sku_id`, "Premium buttons need a sku_id.");
      if (c.label || c.emoji || c.custom_id || c.url) err(p, "Premium buttons cannot have label, emoji, custom_id or url.");
    } else {
      if (!c.custom_id) err(`${p}.custom_id`, "Buttons other than link and premium need a custom_id.");
      if (c.url) err(`${p}.url`, "Only link buttons can have a url.");
    }
    if (c.style !== ButtonStyle.Premium && !c.label && !c.emoji) err(p, "Buttons need a label or an emoji.");
    if (len(c.custom_id) > 100) err(`${p}.custom_id`, "custom_id is longer than 100 characters.");
  };

  const checkSelect = (c: Component, p: string) => selectIssues(c, p, err);

  const checkOverflowMenu = (c: Component, p: string) => {
    if (!isV2) err(p, "Overflow menus need the IS_COMPONENTS_V2 flag (32768).");
    if (c.open !== undefined) warn(`${p}.open`, "open is display only (it draws the menu opened); remove it before sending to Discord.");
    if (c.disabled !== undefined) warn(`${p}.disabled`, "Overflow menus have no disabled field, so Discord ignores it; disable the menu action items instead.");
    const groups = c.groups ?? [];
    if (groups.length < 1 || groups.length > 8) err(`${p}.groups`, `Overflow menus need 1-8 groups (got ${groups.length}).`);
    let items = 0;
    groups.forEach((g, i) => {
      const gp = `${p}.groups[${i}]`;
      if (g.label !== undefined && g.label !== null && (len(g.label) < 1 || len(g.label) > 80)) err(`${gp}.label`, "Group label must be 1-80 characters.");
      const kids = g.components ?? [];
      if (kids.length < 1) err(`${gp}.components`, "Overflow menu groups need at least one menu action item.");
      kids.forEach((k, j) => {
        items++;
        count++;
        const kp = `${gp}.components[${j}]`;
        if (k.type !== ComponentType.MenuActionItem) {
          err(kp, "Overflow menu groups can only contain menu action items (type 26).");
          return;
        }
        const style = k.style ?? MenuActionItemStyle.Default;
        if (style < 1 || style > 3) err(`${kp}.style`, "Menu action item style must be 1 (default), 2 (danger) or 3 (link).");
        if (!k.label || len(k.label) > 80) err(`${kp}.label`, "Menu action item label must be 1-80 characters.");
        if (k.description !== undefined && k.description !== null && (len(k.description) < 1 || len(k.description) > 100))
          err(`${kp}.description`, "Menu action item description must be 1-100 characters.");
        if (style === MenuActionItemStyle.Link) {
          if (!k.url) err(`${kp}.url`, "Link menu action items need a url.");
          if (k.custom_id) err(`${kp}.custom_id`, "Link menu action items cannot have a custom_id.");
          if (len(k.url) > 512) err(`${kp}.url`, "url is longer than 512 characters.");
        } else {
          if (!k.custom_id) err(`${kp}.custom_id`, "Menu action items other than links need a custom_id.");
          if (k.url) err(`${kp}.url`, "Only link menu action items can have a url.");
        }
        if (len(k.custom_id) > 100) err(`${kp}.custom_id`, "custom_id is longer than 100 characters.");
      });
    });
    if (items > 8) err(`${p}.groups`, `${items} menu action items in one overflow menu; the limit is 8 across all groups.`);
  };

  const checkActionRow = (row: Component, p: string) => {
    const kids = row.components ?? [];
    if (!kids.length) err(`${p}.components`, "Action rows need at least one component.");
    const buttons = kids.filter((k) => k.type === ComponentType.Button || k.type === ComponentType.OverflowMenu).length;
    const selects = kids.filter((k) => SELECT_TYPES.has(k.type)).length;
    if (buttons > 5) err(`${p}.components`, `${buttons} buttons and overflow menus in one row; the limit is 5 combined.`);
    if (selects > 1) err(`${p}.components`, "An action row can hold only one select menu.");
    if (selects && buttons) err(`${p}.components`, "An action row cannot mix buttons or overflow menus with a select menu.");
    kids.forEach((k, i) => {
      count++;
      const kp = `${p}.components[${i}]`;
      if (k.type === ComponentType.Button) checkButton(k, kp);
      else if (k.type === ComponentType.OverflowMenu) checkOverflowMenu(k, kp);
      else if (SELECT_TYPES.has(k.type)) checkSelect(k, kp);
      else if (k.type === ComponentType.TextInput) err(kp, "Text inputs can only be used in modals.");
      else err(kp, `Component type ${k.type} cannot be placed in an action row.`);
    });
  };

  const checkV2 = (c: Component, p: string, where: "top" | "container" | "collapsible") => {
    count++;
    const allowed = where === "container" ? V2_IN_CONTAINER : where === "collapsible" ? V2_IN_COLLAPSIBLE : V2_TOP_LEVEL;
    if (!allowed.has(c.type)) {
      const place = where === "container" ? "inside a container" : where === "collapsible" ? "inside a collapsible item" : "at the top level";
      err(p, `Component type ${c.type} is not allowed ${place}.`);
      return;
    }
    switch (c.type) {
      case ComponentType.ActionRow:
        checkActionRow(c, p);
        break;
      case ComponentType.TextDisplay:
        if (!c.content) err(`${p}.content`, "Text displays need content.");
        textChars += len(c.content);
        break;
      case ComponentType.Section: {
        const kids = c.components ?? [];
        if (kids.length < 1 || kids.length > 3) err(`${p}.components`, `Sections need 1-3 text displays (got ${kids.length}).`);
        kids.forEach((k, i) => {
          count++;
          if (k.type !== ComponentType.TextDisplay) err(`${p}.components[${i}]`, "Sections can only contain text displays.");
          else textChars += len(k.content);
        });
        if (!c.accessory) err(`${p}.accessory`, "Sections need an accessory (a button, a thumbnail or an overflow menu).");
        else {
          count++;
          if (c.accessory.type === ComponentType.Button) checkButton(c.accessory, `${p}.accessory`);
          else if (c.accessory.type === ComponentType.OverflowMenu) checkOverflowMenu(c.accessory, `${p}.accessory`);
          else if (c.accessory.type === ComponentType.Thumbnail) {
            if (!c.accessory.media?.url) err(`${p}.accessory.media.url`, "Thumbnails need media.url.");
            if (len(c.accessory.description) > 1024) err(`${p}.accessory.description`, "description is longer than 1024 characters.");
            const size = c.accessory.size;
            if (size !== undefined && size !== null && (!Number.isInteger(size) || size < 0 || size > 4))
              err(`${p}.accessory.size`, "size must be 0 (large responsive), 1 (large), 2 (medium responsive), 3 (medium) or 4 (small).");
          } else err(`${p}.accessory`, "Section accessories must be a button, a thumbnail or an overflow menu.");
        }
        break;
      }
      case ComponentType.MediaGallery: {
        const items = c.items ?? [];
        if (items.length < 1 || items.length > 10) err(`${p}.items`, `Media galleries need 1-10 items (got ${items.length}).`);
        items.forEach((it, i) => {
          if (!it.media?.url) err(`${p}.items[${i}].media.url`, "Gallery items need media.url.");
          if (len(it.description) > 1024) err(`${p}.items[${i}].description`, "description is longer than 1024 characters.");
        });
        break;
      }
      case ComponentType.File:
        if (!c.file?.url?.startsWith("attachment://")) err(`${p}.file.url`, "File components must reference an uploaded file as attachment://<filename>.");
        break;
      case ComponentType.Separator:
        if (c.spacing !== undefined && c.spacing !== 1 && c.spacing !== 2) err(`${p}.spacing`, "spacing must be 1 (small) or 2 (large).");
        break;
      case ComponentType.Container:
        if (!c.components?.length) err(`${p}.components`, "Containers need at least one component.");
        (c.components ?? []).forEach((k, i) => checkV2(k, `${p}.components[${i}]`, "container"));
        if (c.accent_color !== undefined && c.accent_color !== null && (c.accent_color < 0 || c.accent_color > 0xffffff))
          err(`${p}.accent_color`, "accent_color must be between 0 and 16777215.");
        break;
      case ComponentType.Collapsible: {
        // The collapsible and the components in its items count toward the 40; the items don't.
        const items = c.items ?? [];
        if (items.length < 1 || items.length > 10) err(`${p}.items`, `Collapsibles need 1-10 items (got ${items.length}).`);
        items.forEach((it, i) => {
          const ip = `${p}.items[${i}]`;
          if (!it.label || len(it.label) > 100) err(`${ip}.label`, "Collapsible item label must be 1-100 characters.");
          if (it.description !== undefined && it.description !== null && (len(it.description) < 1 || len(it.description) > 100))
            err(`${ip}.description`, "Collapsible item description must be 1-100 characters.");
          if (!it.components?.length) err(`${ip}.components`, "Collapsible items need at least one component.");
          (it.components ?? []).forEach((k, j) => checkV2(k, `${ip}.components[${j}]`, "collapsible"));
        });
        break;
      }
    }
  };

  if (isV2) {
    comps.forEach((c, i) => checkV2(c, `components[${i}]`, "top"));
    if (count > 40) err("components", `The message has ${count} components in total; the limit is 40.`);
    if (textChars > 4000) err("components", `Text displays contain ${textChars} characters in total; the limit is 4000.`);
    if (!comps.length) err("components", "Components V2 messages need at least one component.");
  } else if (comps.length) {
    if (comps.length > 5) err("components", `${comps.length} action rows; the limit is 5.`);
    comps.forEach((c, i) => {
      const p = `components[${i}]`;
      if (c.type === ComponentType.ActionRow) checkActionRow(c, p);
      else if (V2_TOP_LEVEL.has(c.type) || c.type === ComponentType.OverflowMenu)
        err(p, `Component type ${c.type} is a Components V2 component; set flags to include IS_COMPONENTS_V2 (32768).`);
      else err(p, "Top-level components must be action rows (type 1).");
    });
  }

  // custom_id and id uniqueness
  const ids = new Map<string, number>();
  const componentIds = new Map<number, number>();
  const walk = (c: Component) => {
    if (c.custom_id) ids.set(c.custom_id, (ids.get(c.custom_id) ?? 0) + 1);
    countComponentId(componentIds, c);
    c.components?.forEach(walk);
    if (c.accessory) walk(c.accessory);
    c.groups?.forEach((g) => g.components?.forEach(walk));
    if (c.type === ComponentType.Collapsible) c.items?.forEach((it) => it.components?.forEach(walk));
  };
  comps.forEach(walk);
  for (const [id, n] of ids) if (n > 1) err("components", `custom_id "${id}" is used ${n} times; custom_ids must be unique within a message.`);
  for (const [id, n] of componentIds) if (n > 1) err("components", `Component id ${id} is used ${n} times; ids must be unique within a message.`);

  return { valid: errors.length === 0, errors, warnings };
}

const LABEL_CHILDREN = new Set<number>([
  ComponentType.TextInput,
  ...SELECT_TYPES,
  ComponentType.FileUpload,
  ComponentType.RadioGroup,
  ComponentType.CheckboxGroup,
  ComponentType.Checkbox,
  ComponentType.ColorPicker,
]);

/**
 * Checks a modal (the data of a MODAL interaction response) against Discord's limits: 1-5
 * top-level Text Displays and Labels (or legacy action rows holding a text input), and the
 * rules of each component inside a Label.
 */
export function validateModal(modal: ModalPayload): ValidationResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });
  const warn = (path: string, message: string) => warnings.push({ path, message });
  const customId = (c: Component, p: string) => {
    if (!c.custom_id || len(c.custom_id) > 100) err(`${p}.custom_id`, "custom_id must be 1-100 characters.");
  };
  const minMax = (c: Component, p: string, limit: number, defaultMax: number) => {
    const min = c.min_values ?? 1;
    const max = c.max_values ?? defaultMax;
    if (min < 0 || min > limit) err(`${p}.min_values`, `min_values must be 0-${limit}.`);
    if (max < 1 || max > limit) err(`${p}.max_values`, `max_values must be 1-${limit}.`);
    if (min > max) err(p, "min_values cannot be greater than max_values.");
    if ((c.required ?? true) && c.min_values === 0) err(`${p}.min_values`, "min_values must be omitted or at least 1 when required is omitted or true.");
  };
  const options = (c: Component, p: string, min: number, max: number) => {
    const opts = c.options ?? [];
    if (opts.length < min || opts.length > max) err(`${p}.options`, `Needs ${min}-${max} options (got ${opts.length}).`);
    const values = new Set<string>();
    opts.forEach((o, i) => {
      if (!o.label || len(o.label) > 100) err(`${p}.options[${i}].label`, "Option label must be 1-100 characters.");
      if (!o.value || len(o.value) > 100) err(`${p}.options[${i}].value`, "Option value must be 1-100 characters.");
      if (len(o.description) > 100) err(`${p}.options[${i}].description`, "Option description is longer than 100 characters.");
      if (values.has(o.value)) err(`${p}.options[${i}].value`, `Duplicate option value "${o.value}".`);
      values.add(o.value);
    });
    return opts;
  };

  const textInput = (c: Component, p: string, legacy: boolean) => {
    customId(c, p);
    if (c.style !== 1 && c.style !== 2) err(`${p}.style`, "Text input style must be 1 (short) or 2 (paragraph).");
    if (legacy) {
      if (!c.label || len(c.label) > 45) err(`${p}.label`, "A text input in an action row needs a label of 1-45 characters.");
    } else if (c.label !== undefined) {
      warn(`${p}.label`, "label on a text input is deprecated and not shown inside a Label; use the Label's label.");
    }
    const min = c.min_length;
    const max = c.max_length;
    if (min !== undefined && (min < 0 || min > 4000)) err(`${p}.min_length`, "min_length must be 0-4000.");
    if (max !== undefined && (max < 1 || max > 4000)) err(`${p}.max_length`, "max_length must be 1-4000.");
    if (min !== undefined && max !== undefined && min > max) err(p, "min_length cannot be greater than max_length.");
    if (len(c.placeholder) > 100) err(`${p}.placeholder`, "placeholder is longer than 100 characters.");
    if (len(c.value) > 4000) err(`${p}.value`, "value is longer than 4000 characters.");
    if (c.value !== undefined && max !== undefined && len(c.value) > max) err(`${p}.value`, `value is longer than max_length (${max}).`);
  };

  const labelChild = (c: Component, p: string) => {
    if (!LABEL_CHILDREN.has(c.type)) {
      err(p, `Component type ${c.type} cannot be placed in a Label.`);
      return;
    }
    if (c.disabled) err(`${p}.disabled`, "Modals cannot have disabled components.");
    switch (c.type) {
      case ComponentType.TextInput:
        textInput(c, p, false);
        break;
      case ComponentType.FileUpload:
        customId(c, p);
        minMax(c, p, 10, 1);
        if ((c.file_types?.length ?? 0) > 10) err(`${p}.file_types`, "file_types can list at most 10 types.");
        break;
      case ComponentType.RadioGroup: {
        customId(c, p);
        const opts = options(c, p, 2, 10);
        if (opts.filter((o) => o.default).length > 1) err(`${p}.options`, "A radio group can have only one default option.");
        break;
      }
      case ComponentType.CheckboxGroup: {
        customId(c, p);
        const opts = options(c, p, 1, 10);
        minMax(c, p, 10, opts.length || 1);
        if (opts.filter((o) => o.default).length > (c.max_values ?? opts.length)) err(`${p}.options`, "More options are marked default than max_values allows.");
        break;
      }
      case ComponentType.ColorPicker:
        customId(c, p);
        if (c.default !== undefined && (typeof c.default !== "number" || !Number.isInteger(c.default) || c.default < 0 || c.default > 0xffffff))
          err(`${p}.default`, "default must be an RGB integer from 0 (0x000000) to 16777215 (0xFFFFFF).");
        break;
      case ComponentType.Checkbox:
        customId(c, p);
        if (c.required !== undefined) warn(`${p}.required`, "Checkboxes cannot be required; use a Checkbox Group with one option and required instead.");
        break;
      default:
        selectIssues(c, p, err);
        if ((c.required ?? true) && c.min_values === 0) err(`${p}.min_values`, "min_values must be omitted or at least 1 when required is omitted or true.");
    }
  };

  if (!modal.custom_id || len(modal.custom_id) > 100) err("custom_id", "custom_id must be 1-100 characters.");
  if (!modal.title || len(modal.title) > 45) err("title", `title must be 1-45 characters (got ${len(modal.title)}).`);
  const comps = modal.components ?? [];
  if (comps.length < 1 || comps.length > 5) err("components", `Modals need 1-5 components (got ${comps.length}).`);
  let textChars = 0;
  comps.forEach((c, i) => {
    const p = `components[${i}]`;
    switch (c.type) {
      case ComponentType.TextDisplay:
        if (!c.content) err(`${p}.content`, "Text displays need content.");
        textChars += len(c.content);
        break;
      case ComponentType.Label:
        if (!c.label || len(c.label) > 45) err(`${p}.label`, `Label text must be 1-45 characters (got ${len(c.label)}).`);
        if (len(c.description) > 100) err(`${p}.description`, "Label description is longer than 100 characters.");
        if (!c.component) err(`${p}.component`, "Labels need a component.");
        else labelChild(c.component, `${p}.component`);
        break;
      case ComponentType.ActionRow: {
        const kids = c.components ?? [];
        if (kids.length !== 1 || kids[0].type !== ComponentType.TextInput) {
          err(p, "An action row in a modal can only hold a single text input; put other components in a Label.");
        } else {
          warn(p, "Text inputs in action rows are deprecated; put the text input in a Label (type 18).");
          textInput(kids[0], `${p}.components[0]`, true);
        }
        break;
      }
      default:
        err(p, `Component type ${c.type} is not allowed at the top level of a modal; use Text Display (10) or Label (18).`);
    }
  });
  if (textChars > 4000) err("components", `Text displays contain ${textChars} characters in total; the limit is 4000.`);

  const ids = new Map<string, number>();
  const componentIds = new Map<number, number>();
  const walk = (c: Component) => {
    if (c.custom_id) ids.set(c.custom_id, (ids.get(c.custom_id) ?? 0) + 1);
    countComponentId(componentIds, c);
    c.components?.forEach(walk);
    if (c.component) walk(c.component);
  };
  comps.forEach(walk);
  for (const [id, n] of ids) if (n > 1) err("components", `custom_id "${id}" is used ${n} times; custom_ids must be unique within a modal.`);
  for (const [id, n] of componentIds) if (n > 1) err("components", `Component id ${id} is used ${n} times; ids must be unique within a modal.`);

  return { valid: errors.length === 0, errors, warnings };
}
