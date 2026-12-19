/**
 * Discord IDs (snowflakes) are 64-bit integers, but JSON numbers reach this server as JavaScript doubles,
 * which are exact only up to 2^53. Any snowflake made since about 2016 is larger, so an ID sent as a bare
 * number arrives rounded (1571634408115675288 becomes 1571634408115675400) and the preview silently uses
 * the wrong ID, for example a custom emoji's CDN link. Discord's API and discord.js send IDs as strings,
 * so the tools accept them only as strings and reject numbers with a clear message.
 */

/** Keys whose value is a list of IDs, e.g. allowed_mentions.users. */
const ID_LIST_KEYS = new Set(["users", "roles", "sticker_ids", "applied_tags"]);

export interface NumericId {
	path: (string | number)[];
	value: number;
}

function isIdKey(key: string): boolean {
	return key === "id" || key.endsWith("_id");
}

/**
 * Every place in a payload where a Discord ID is given as a number.
 *
 * Two numeric `id` fields are not snowflakes and are allowed: a component's `id` (an int32 identifier on
 * objects with a numeric `type`) and an attachment's `id` (the index of the uploaded file).
 */
export function findNumericIds(value: unknown): NumericId[] {
	const found: NumericId[] = [];
	const walk = (v: unknown, path: (string | number)[], parentKey?: string) => {
		if (Array.isArray(v)) {
			v.forEach((item, i) => {
				if (typeof item === "number" && parentKey && ID_LIST_KEYS.has(parentKey))
					found.push({ path: [...path, i], value: item });
				else walk(item, [...path, i], parentKey);
			});
			return;
		}
		if (!v || typeof v !== "object") return;
		const obj = v as Record<string, unknown>;
		for (const [key, child] of Object.entries(obj)) {
			if (typeof child === "number" && isIdKey(key)) {
				const componentId = key === "id" && typeof obj.type === "number";
				const attachmentIndex = key === "id" && parentKey === "attachments";
				if (!componentId && !attachmentIndex)
					found.push({ path: [...path, key], value: child });
				continue;
			}
			walk(child, [...path, key], key);
		}
	};
	walk(value, []);
	return found;
}

export function numericIdMessage(value: number): string {
	const rounded = !Number.isSafeInteger(value)
		? ` This one is larger than JavaScript can hold exactly (2^53), so it has already been rounded to ${value}.`
		: "";
	return `Discord IDs must be strings, e.g. "1571634408115675288", not numbers.${rounded} Send every ID (emoji, user, role, channel, SKU) as a JSON string, as the Discord API and discord.js do.`;
}
