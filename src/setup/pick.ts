/**
 * A multi-select in @clack/prompts' style, except that ticked rows keep a
 * white label. The stock prompt dims every row but the highlighted one, which
 * makes ticked items look unselected.
 */
import { MultiSelectPrompt } from "@clack/core";
import {
  formatInstructionFooter,
  limitOptions,
  MULTISELECT_INSTRUCTIONS,
  S_BAR,
  S_BAR_END,
  S_CHECKBOX_ACTIVE,
  S_CHECKBOX_INACTIVE,
  S_CHECKBOX_SELECTED,
  symbol,
} from "@clack/prompts";
import { styleText } from "node:util";

export interface PickOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

export function pickMany(opts: { message: string; options: PickOption[]; initialValues: string[] }): Promise<string[] | symbol> {
  const hint = (o: PickOption) => (o.hint ? ` ${styleText("dim", `(${o.hint})`)}` : "");
  const row = (o: PickOption, active: boolean, selected: boolean) => {
    if (o.disabled) return `${styleText("gray", S_CHECKBOX_INACTIVE)} ${styleText(["strikethrough", "gray"], o.label)}${hint(o)}`;
    const box = selected ? styleText("green", S_CHECKBOX_SELECTED) : active ? styleText("cyan", S_CHECKBOX_ACTIVE) : styleText("dim", S_CHECKBOX_INACTIVE);
    const label = selected || active ? o.label : styleText("dim", o.label);
    return `${box} ${label}${hint(o)}`;
  };

  return new MultiSelectPrompt<PickOption>({
    options: opts.options,
    initialValues: opts.initialValues,
    required: false,
    render() {
      const header = `${styleText("gray", S_BAR)}\n${symbol(this.state)}  ${opts.message}\n`;
      const chosen = this.options.filter((o) => (this.value ?? []).includes(o.value));
      if (this.state === "submit") {
        return `${header}${styleText("gray", S_BAR)}  ${chosen.map((o) => styleText("dim", o.label)).join(styleText("dim", ", ")) || styleText("dim", "none")}`;
      }
      if (this.state === "cancel") {
        return `${header}${styleText("gray", S_BAR)}  ${chosen.map((o) => styleText(["strikethrough", "dim"], o.label)).join(styleText("dim", ", "))}\n${styleText("gray", S_BAR)}`;
      }
      const bar = `${styleText("cyan", S_BAR)}  `;
      const footer = formatInstructionFooter(undefined, MULTISELECT_INSTRUCTIONS, true);
      const rows = limitOptions({
        options: this.options,
        cursor: this.cursor,
        columnPadding: bar.length,
        rowPadding: header.split("\n").length + footer.length + 1,
        style: (o: PickOption, active: boolean) => row(o, active, (this.value ?? []).includes(o.value)),
      });
      return `${header}${bar}${rows.join(`\n${bar}`)}\n${footer.join("\n")}\n`;
    },
  }).prompt() as Promise<string[] | symbol>;
}
