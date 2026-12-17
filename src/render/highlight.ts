/**
 * A small syntax highlighter that classifies tokens the way Discord's code
 * block highlighter does: keyword, operator, number, function, string, comment.
 * Identifiers and punctuation keep the default code colour.
 */
import { esc } from "./util.js";

interface Lang {
  keywords: Set<string>;
  constants?: Set<string>;
  line?: string[];
  block?: [string, string][];
  strings: string[];
  template?: boolean;
}

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

const C_LIKE_CONST = words("true false null undefined NaN Infinity nullptr nil None True False");

const JS: Lang = {
  keywords: words(
    "async await break case catch class const continue debugger default delete do else export extends finally for from function get if import in instanceof let new of return set static super switch this throw try typeof var void while with yield as interface type enum implements namespace declare readonly private protected public abstract keyof satisfies",
  ),
  constants: C_LIKE_CONST,
  line: ["//"],
  block: [["/*", "*/"]],
  strings: ['"', "'", "`"],
  template: true,
};

const LANGS: Record<string, Lang> = {
  js: JS,
  javascript: JS,
  jsx: JS,
  ts: JS,
  typescript: JS,
  tsx: JS,
  mjs: JS,
  cjs: JS,
  json: { keywords: words(""), constants: words("true false null"), strings: ['"'] },
  py: {
    keywords: words(
      "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case print self",
    ),
    constants: words("True False None"),
    line: ["#"],
    strings: ['"""', "'''", '"', "'"],
  },
  rs: {
    keywords: words(
      "as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while",
    ),
    constants: words("true false None Some Ok Err"),
    line: ["//"],
    block: [["/*", "*/"]],
    strings: ['"'],
  },
  go: {
    keywords: words(
      "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var",
    ),
    constants: words("true false nil iota"),
    line: ["//"],
    block: [["/*", "*/"]],
    strings: ['"', "`", "'"],
  },
  java: {
    keywords: words(
      "abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while var record",
    ),
    constants: C_LIKE_CONST,
    line: ["//"],
    block: [["/*", "*/"]],
    strings: ['"', "'"],
  },
  cs: {
    keywords: words(
      "abstract as async await base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw try typeof uint ulong unchecked unsafe ushort using var virtual void volatile while",
    ),
    constants: C_LIKE_CONST,
    line: ["//"],
    block: [["/*", "*/"]],
    strings: ['"', "'"],
  },
  c: {
    keywords: words(
      "auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while class namespace template typename public private protected virtual using new delete this operator bool",
    ),
    constants: C_LIKE_CONST,
    line: ["//"],
    block: [["/*", "*/"]],
    strings: ['"', "'"],
  },
  sh: {
    keywords: words("if then else elif fi for while do done case esac in function return local export echo exit"),
    constants: words("true false"),
    line: ["#"],
    strings: ['"', "'"],
  },
  sql: {
    keywords: words(
      "select from where and or not insert into values update set delete create table drop alter add join left right inner outer on as group by order having limit offset distinct union all null is in like between primary key foreign references default index view",
    ),
    line: ["--"],
    block: [["/*", "*/"]],
    strings: ["'", '"'],
  },
  lua: {
    keywords: words("and break do else elseif end for function goto if in local not or repeat return then until while"),
    constants: words("true false nil"),
    line: ["--"],
    strings: ['"', "'"],
  },
  rb: {
    keywords: words("alias and begin break case class def do else elsif end ensure for if in module next not or redo rescue retry return self super then undef unless until when while yield require puts"),
    constants: words("true false nil"),
    line: ["#"],
    strings: ['"', "'"],
  },
};
LANGS.python = LANGS.py;
LANGS.rust = LANGS.rs;
LANGS.golang = LANGS.go;
LANGS.csharp = LANGS.cs;
LANGS["c#"] = LANGS.cs;
LANGS.cpp = LANGS.c;
LANGS["c++"] = LANGS.c;
LANGS.h = LANGS.c;
LANGS.bash = LANGS.sh;
LANGS.shell = LANGS.sh;
LANGS.zsh = LANGS.sh;
LANGS.ruby = LANGS.rb;
LANGS.kotlin = LANGS.java;
LANGS.kt = LANGS.java;

const OPERATORS = /^(?:===|!==|=>|==|!=|<=|>=|&&|\|\||\?\?|\+\+|--|\*\*|<<|>>|[=+\-*/%<>!&|^~?])/;
const PUNCT = /^[()[\]{};,.:@]/;
const NUMBER = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)[a-zA-Z]*/;
const IDENT = /^[A-Za-z_$][\w$]*/;

const span = (cls: string, text: string) => `<span class="hl-${cls}">${esc(text)}</span>`;

export function highlight(code: string, lang?: string): string {
  const l = lang ? LANGS[lang] : undefined;
  if (!l) return esc(code);
  const sql = lang === "sql";
  let out = "";
  let i = 0;
  const pending: string[] = [];
  const flush = () => {
    if (pending.length) out += esc(pending.join(""));
    pending.length = 0;
  };
  while (i < code.length) {
    const rest = code.slice(i);
    const lc = l.line?.find((p) => rest.startsWith(p));
    if (lc) {
      const end = rest.indexOf("\n");
      const text = end < 0 ? rest : rest.slice(0, end);
      flush();
      out += span("c", text);
      i += text.length;
      continue;
    }
    const bc = l.block?.find(([s]) => rest.startsWith(s));
    if (bc) {
      const end = rest.indexOf(bc[1], bc[0].length);
      const text = end < 0 ? rest : rest.slice(0, end + bc[1].length);
      flush();
      out += span("c", text);
      i += text.length;
      continue;
    }
    const q = l.strings.find((s) => rest.startsWith(s));
    if (q) {
      flush();
      i += lexString(code, i, q, l, (html) => (out += html));
      continue;
    }
    const num = NUMBER.exec(rest);
    if (num && !/[\w$]/.test(code[i - 1] ?? "")) {
      flush();
      out += span("n", num[0]);
      i += num[0].length;
      continue;
    }
    const id = IDENT.exec(rest);
    if (id) {
      flush();
      const w = id[0];
      const key = sql ? w.toLowerCase() : w;
      if (l.keywords.has(key)) out += span("k", w);
      else if (l.constants?.has(w)) out += span("n", w);
      else if (/^\s*\(/.test(code.slice(i + w.length))) out += span("f", w);
      else out += esc(w);
      i += w.length;
      continue;
    }
    const op = OPERATORS.exec(rest);
    if (op) {
      flush();
      out += span("o", op[0]);
      i += op[0].length;
      continue;
    }
    pending.push(code[i]);
    i++;
    if (PUNCT.test(code[i - 1])) flush();
  }
  flush();
  return out;
}

/** Lexes a string starting at `start` with quote `q`; emits HTML; returns consumed length. */
function lexString(code: string, start: number, q: string, l: Lang, emit: (html: string) => void): number {
  let i = start + q.length;
  let buf = q;
  while (i < code.length) {
    if (code[i] === "\\") {
      buf += code.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (code.startsWith(q, i)) {
      buf += q;
      i += q.length;
      break;
    }
    if (l.template && q === "`" && code.startsWith("${", i)) {
      emit(span("s", buf));
      buf = "";
      // interpolation: highlight the expression inside ${ }
      let depth = 1;
      let j = i + 2;
      while (j < code.length && depth > 0) {
        if (code[j] === "{") depth++;
        else if (code[j] === "}") depth--;
        if (depth > 0) j++;
      }
      emit(esc("${") + highlight(code.slice(i + 2, j), "js") + esc("}"));
      i = j + 1;
      continue;
    }
    if (q.length === 1 && q !== "`" && code[i] === "\n") break;
    buf += code[i];
    i++;
  }
  if (buf) emit(span("s", buf));
  return i - start;
}
