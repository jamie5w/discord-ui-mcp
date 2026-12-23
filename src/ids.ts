/**
 * Discord IDs are 64-bit, but JSON numbers arrive as doubles and lose precision above 2^53,
 * so IDs are accepted only as strings.
 */

/** Keys whose value is a list of IDs. */
const ID_LIST_KEYS = new Set(["users", "roles", "sticker_ids", "applied_tags"]);

export interface NumericId {
	path: (string | number)[];
	value: number;
}

function isIdKey(key: string): boolean {
	return key === "id" || key.endsWith("_id");
}

/** Every place in a payload where a Discord ID is given as a number. Component ids and attachment ids are not Discord IDs and may be numbers. */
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
				const attachmentId = key === "id" && parentKey === "attachments";
				if (!componentId && !attachmentId)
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
		? ` This one is too large to be exact and has been rounded to ${value}.`
		: "";
	return `Discord IDs must be strings, not numbers.${rounded} Send every ID as a JSON string.`;
}
