/** Line-numbered BASIC shared by the 8-bit exhibits. The C64 dialect follows BASIC V2. */

export type Val = number | string;

function straightQuotes(s: string): string {
  return s.replace(/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB]/g, '"').replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'");
}

export interface BasicHost {
  print: (s: string, newline?: boolean) => void;
  clear: () => void;
  poke?: (addr: number, val: number) => void;
  sys?: (addr: number) => void;
  setcolor?: (reg: number, hue: number, lum: number) => void;
  graphics?: (mode: number) => void;
  /** Map CHR$ to a glyph. Return "\x0c" to clear the screen (C64 CHR$(147)). */
  chr?: (code: number) => string;
}
export interface Dialect { name: "c64" | "s800"; error: (msg: string, line?: number) => string; ready: string }

export const C64_DIALECT: Dialect = { name: "c64", ready: "READY.", error: (m, l) => `?${m.toUpperCase()}  ERROR${l !== undefined ? ` IN ${l}` : ""}` };
const S800_CODES: Record<string, number> = { "syntax": 17, "undef'd statement": 12, "next without for": 13, "return without gosub": 16, "type mismatch": 8, "division by zero": 11, "out of data": 6, "illegal quantity": 3, "overflow": 2 };
export const S800_DIALECT: Dialect = { name: "s800", ready: "READY", error: (m, l) => `ERROR-  ${S800_CODES[m.toLowerCase()] ?? 17}${l !== undefined ? ` AT LINE ${l}` : ""}` };

class BasicError extends Error {}

type Tok = { t: "num"; v: number } | { t: "str"; v: string } | { t: "id"; v: string } | { t: "op"; v: string };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t") { i++; continue; }
    if (c === '"') {
      let v = "";
      i++;
      while (i < src.length) {
        if (src[i] === '"') { if (src[i + 1] === '"') { v += '"'; i += 2; continue; } i++; break; }
        v += src[i++];
      }
      out.push({ t: "str", v });
      continue;
    }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const n = parseFloat(src.slice(i, j));
      if (!Number.isFinite(n)) throw new BasicError("syntax");
      out.push({ t: "num", v: n });
      i = j;
      continue;
    }
    if (/[A-Z]/i.test(c)) {
      let j = i;
      while (j < src.length && /[A-Z0-9]/i.test(src[j])) j++;
      if (src[j] === "$") j++;
      out.push({ t: "id", v: src.slice(i, j).toUpperCase() });
      i = j;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === "<>" || two === "<=" || two === ">=") { out.push({ t: "op", v: two }); i += 2; continue; }
    out.push({ t: "op", v: c });
    i++;
  }
  return out;
}

/** Split on ':' outside quotes. REM swallows the rest of the line, including colons. */
export function splitStatements(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  const isRem = () => /^REM\b/i.test(cur.trim());
  for (const ch of line) {
    if (ch === '"') q = !q;
    if (ch === ":" && !q && !isRem()) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  const last = cur.trim();
  if (last || out.length === 0) out.push(last);
  return out.filter((s, i, a) => s.length > 0 || a.length === 1);
}

function fmtNum(v: number): string {
  if (!Number.isFinite(v)) throw new BasicError("overflow");
  if (Object.is(v, -0)) v = 0;
  const s = Number.isInteger(v) ? String(v) : String(Math.round(v * 1e8) / 1e8);
  return s.replace(/^0\./, ".").replace(/^-0\./, "-.");
}

/** C64 AND/OR/NOT operate on 16-bit signed integers. */
function i16(n: number): number {
  if (!Number.isFinite(n)) throw new BasicError("illegal quantity");
  let x = Math.trunc(n) & 0xffff;
  if (x >= 0x8000) x -= 0x10000;
  return x;
}

interface DataItem { line: number; v: Val }
interface ForFrame { v: string; to: number; step: number; li: number; si: number }
interface InputWait { names: string[]; index: number; prompt: string }

function parseItems(src: string): Val[] {
  const items: Val[] = [];
  let i = 0;
  const s = src.trim();
  if (!s) return items;
  while (i < s.length) {
    while (s[i] === " ") i++;
    if (i >= s.length) break;
    if (s[i] === '"') {
      let v = "";
      i++;
      while (i < s.length) {
        if (s[i] === '"') { if (s[i + 1] === '"') { v += '"'; i += 2; continue; } i++; break; }
        v += s[i++];
      }
      items.push(v);
    } else {
      let j = i;
      while (j < s.length && s[j] !== ",") j++;
      const raw = s.slice(i, j).trim();
      if (raw === "") items.push("");
      else if (/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(raw)) items.push(parseFloat(raw));
      else items.push(raw);
      i = j;
    }
    while (s[i] === " ") i++;
    if (s[i] === ",") i++;
    else if (i < s.length) throw new BasicError("syntax");
  }
  return items;
}

function parseListRange(spec: string): { from: number; to: number } | null {
  const s = spec.trim();
  if (!s) return { from: -Infinity, to: Infinity };
  const m = s.match(/^(\d+)?\s*(-\s*(\d+)?)?$/);
  if (!m) return null;
  const dash = s.includes("-");
  if (!dash) { if (!m[1]) return null; const n = parseInt(m[1], 10); return { from: n, to: n }; }
  if (!m[1] && !m[3]) return null;
  return { from: m[1] ? parseInt(m[1], 10) : -Infinity, to: m[3] ? parseInt(m[3], 10) : Infinity };
}

export class Basic {
  program = new Map<number, string>();
  vars = new Map<string, Val>();
  private lines: number[] = [];
  private pc = { li: 0, si: 0 };
  private stmts: string[][] = [];
  private gosub: { li: number; si: number }[] = [];
  private fors: ForFrame[] = [];
  private data: DataItem[] = [];
  private dataPtr = 0;
  private inputWait: InputWait | null = null;
  private rnd = 0.5;
  running = false;
  direct = false;
  /** Paused on INPUT. The console should accept a line and call supplyInput. */
  waiting = false;
  lastLine?: number;
  /** Characters printed since RUN — used for secrets. */
  printed = "";
  host: BasicHost;
  dialect: Dialect;

  constructor(host: BasicHost, dialect: Dialect) { this.host = host; this.dialect = dialect; }

  enter(line: string): "stored" | "exec" {
    const src = straightQuotes(line);
    const m = src.match(/^\s*(\d+)\s*(.*)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (m[2].trim()) this.program.set(n, m[2].trim());
      else this.program.delete(n);
      return "stored";
    }
    return "exec";
  }

  list(range = "") {
    const span = parseListRange(range);
    if (!span) { this.host.print(this.dialect.error("syntax")); return; }
    for (const n of [...this.program.keys()].sort((a, b) => a - b)) {
      if (n < span.from || n > span.to) continue;
      this.host.print(`${n} ${this.program.get(n)}`);
    }
  }

  newProgram() { this.program.clear(); this.data = []; this.clr(); }

  private clr() {
    this.vars.clear();
    this.gosub = [];
    this.fors = [];
    this.dataPtr = 0;
  }

  private rebuild() {
    this.lines = [...this.program.keys()].sort((a, b) => a - b);
    this.stmts = this.lines.map((n) => splitStatements(this.program.get(n)!));
    this.data = [];
    this.lines.forEach((n, li) => {
      for (const st of this.stmts[li]) {
        if (/^DATA\b/i.test(st)) {
          for (const v of parseItems(st.replace(/^DATA/i, ""))) this.data.push({ line: n, v });
        }
      }
    });
  }

  start(fromLine?: number) {
    this.rebuild();
    this.clr();
    this.printed = "";
    this.inputWait = null;
    this.waiting = false;
    this.direct = false;
    let li = 0;
    if (fromLine !== undefined) {
      li = this.lines.indexOf(fromLine);
      if (li < 0) { this.host.print(this.dialect.error("undef'd statement")); this.running = false; return false; }
    }
    this.pc = { li, si: 0 };
    this.lastLine = this.lines[li];
    this.running = this.lines.length > 0;
    return this.running;
  }

  /** Run a direct-mode line. Returns true if the program is still going (GOTO/RUN or INPUT). */
  execDirect(line: string): boolean {
    const src = straightQuotes(line);
    this.rebuild();
    this.direct = true;
    this.running = true;
    this.waiting = false;
    const parts = splitStatements(src);
    try {
      for (const s of parts) {
        const r = this.exec(s);
        if (this.waiting) return true;
        if (r === "jump") { this.direct = false; return true; }
        if (!this.running) break;
      }
    } catch (e) {
      this.fail(e, false);
    }
    this.running = false;
    this.direct = false;
    return false;
  }

  /**
   * Execute up to n statements. Returns false when the program ended or is waiting for INPUT.
   * Callers must check `waiting` before treating false as "finished".
   */
  step(n = 40): boolean {
    if (this.waiting) return false;
    for (let k = 0; k < n && this.running && !this.waiting; k++) {
      if (this.pc.li >= this.lines.length) { this.running = false; break; }
      const line = this.stmts[this.pc.li];
      if (!line || this.pc.si >= line.length) { this.pc.li++; this.pc.si = 0; continue; }
      const s = line[this.pc.si];
      this.lastLine = this.lines[this.pc.li];
      this.pc.si++;
      try { this.exec(s); }
      catch (e) { this.fail(e, true); }
    }
    return this.running && !this.waiting;
  }

  stop() { this.running = false; this.waiting = false; this.inputWait = null; }

  /** Feed the line the user typed at an INPUT prompt. */
  supplyInput(line: string): "ok" | "redo" | "more" {
    const spec = this.inputWait;
    if (!spec) return "ok";
    const src = straightQuotes(line).trim();
    if (!src) {
      const name = spec.names[spec.index];
      if (name?.endsWith("$") && spec.index === spec.names.length - 1) {
        this.vars.set(name, "");
        this.inputWait = null;
        this.waiting = false;
        this.running = true;
        return "ok";
      }
      this.host.print("?REDO FROM START");
      spec.index = 0;
      this.host.print((spec.prompt ? spec.prompt : "") + "? ", false);
      return "redo";
    }
    let items: Val[] = [];
    try { items = parseItems(src); }
    catch { items = [src]; }
    let used = 0;
    while (spec.index < spec.names.length && used < items.length) {
      const name = spec.names[spec.index];
      const item = items[used++];
      if (name.endsWith("$")) {
        this.vars.set(name, typeof item === "string" ? item : String(item));
        spec.index++;
        continue;
      }
      const n = typeof item === "number" ? item : null;
      if (n === null || !Number.isFinite(n)) {
        this.host.print("?REDO FROM START");
        spec.index = 0;
        this.host.print((spec.prompt ? spec.prompt : "") + "? ", false);
        return "redo";
      }
      this.vars.set(name, n);
      spec.index++;
    }
    if (used < items.length) this.host.print("?EXTRA IGNORED");
    if (spec.index < spec.names.length) {
      this.host.print("?? ", false);
      return "more";
    }
    this.inputWait = null;
    this.waiting = false;
    this.running = true;
    return "ok";
  }

  private fail(e: unknown, inProgram: boolean) {
    const msg = e instanceof BasicError ? e.message : "syntax";
    this.host.print(this.dialect.error(msg, inProgram ? this.lastLine : undefined));
    this.running = false;
    this.waiting = false;
    this.inputWait = null;
  }

  private jump(n: number): "jump" {
    const li = this.lines.indexOf(n);
    if (li < 0) throw new BasicError("undef'd statement");
    this.pc = { li, si: 0 };
    this.running = true;
    return "jump";
  }

  private keyword(s: string): { kw: string; rest: string } {
    const up = s.trim();
    const u = up.toUpperCase();
    if (u.startsWith("?")) return { kw: "?", rest: up.slice(1).trim() };
    const keys = ["GRAPHICS", "SETCOLOR", "RESTORE", "RETURN", "GOSUB", "PRINT", "INPUT", "NEXT", "READ", "DATA", "GOTO", "POKE", "HOME", "LIST", "STOP", "THEN", "FOR", "LET", "REM", "RUN", "CLR", "CLS", "SYS", "END", "NEW", "IF", "GR"];
    for (const k of keys) {
      if (!u.startsWith(k)) continue;
      const after = u[k.length] ?? "";
      if (after && /[A-Z$]/.test(after)) continue;
      return { kw: k, rest: up.slice(k.length).trim() };
    }
    return { kw: "", rest: up };
  }

  private exec(s: string): "jump" | void {
    if (!s) return;
    const { kw, rest } = this.keyword(s);
    if (kw === "?" || kw === "PRINT") return this.doPrint(s.slice(kw === "?" ? 1 : 5));
    if (kw === "REM") { this.pc.si = 1e9; return; }
    if (kw === "END") { this.running = false; return; }
    if (kw === "STOP") {
      this.host.print(`BREAK IN ${this.lastLine ?? 0}`);
      this.running = false;
      return;
    }
    if (kw === "GOTO") return this.jump(this.num(rest));
    if (kw === "GOSUB") {
      if (this.gosub.length > 200) throw new BasicError("out of memory");
      this.gosub.push({ ...this.pc });
      return this.jump(this.num(rest));
    }
    if (kw === "RETURN") {
      const r = this.gosub.pop();
      if (!r) throw new BasicError("return without gosub");
      this.pc = r;
      return;
    }
    if (kw === "RUN") {
      const from = rest ? this.num(rest) : undefined;
      this.start(from);
      return "jump";
    }
    if (kw === "CLR") { this.clr(); return; }
    if (kw === "CLS" || kw === "HOME") { this.host.clear(); return; }
    if (kw === "NEW") { this.newProgram(); this.running = false; return; }
    if (kw === "LIST") { this.list(rest); return; }
    if (kw === "IF") return this.doIf(s);
    if (kw === "FOR") return this.doFor(s);
    if (kw === "NEXT") return this.doNext(rest);
    if (kw === "POKE") {
      const [a, b] = splitArgs(rest);
      this.host.poke?.(this.num(a ?? ""), this.num(b ?? "0"));
      return;
    }
    if (kw === "SYS") { this.host.sys?.(this.num(rest)); return; }
    if (kw === "SETCOLOR") {
      const [a, b, c] = splitArgs(rest);
      this.host.setcolor?.(this.num(a ?? "0"), this.num(b ?? "0"), this.num(c ?? "0"));
      return;
    }
    if (kw === "GRAPHICS" || kw === "GR") { this.host.graphics?.(this.num(rest)); return; }
    if (kw === "DATA") return;
    if (kw === "READ") return this.doRead(rest);
    if (kw === "RESTORE") {
      if (!rest) { this.dataPtr = 0; return; }
      const n = this.num(rest);
      const i = this.data.findIndex((d) => d.line >= n);
      this.dataPtr = i < 0 ? this.data.length : i;
      return;
    }
    if (kw === "INPUT") return this.doInput(rest);
    const assign = s.replace(/^LET\s+/i, "").match(/^([A-Z][A-Z0-9]*\$?)\s*=\s*(.+)$/i);
    if (assign) {
      const name = assign[1].toUpperCase();
      const v = this.eval(assign[2]);
      if (name.endsWith("$") !== (typeof v === "string")) throw new BasicError("type mismatch");
      this.vars.set(name, v);
      return;
    }
    throw new BasicError("syntax");
  }

  private doIf(s: string): "jump" | void {
    const up = s.toUpperCase();
    let q = false;
    let at = -1;
    let kw = "";
    for (let i = 2; i < s.length; i++) {
      if (s[i] === '"') q = !q;
      if (q) continue;
      if (i > 0 && /[A-Z0-9$]/i.test(s[i - 1])) continue;
      if (up.startsWith("THEN", i) && !/[A-Z0-9$]/i.test(s[i + 4] ?? "")) { at = i; kw = "THEN"; break; }
      if (up.startsWith("GOTO", i) && !/[A-Z0-9$]/i.test(s[i + 4] ?? "")) { at = i; kw = "GOTO"; break; }
    }
    if (at < 0) throw new BasicError("syntax");
    const cond = s.slice(2, at).trim();
    const then = s.slice(at + kw.length).trim();
    if (!this.truthy(this.eval(cond))) { this.pc.si = 1e9; return; }
    const body = kw === "GOTO" ? `GOTO ${then}` : then;
    if (/^\d+$/.test(body.trim())) return this.jump(parseInt(body.trim(), 10));
    for (const part of splitStatements(body)) {
      const r = this.exec(part);
      if (r) return r;
      if (!this.running || this.waiting) return;
    }
  }

  private doFor(s: string) {
    const m = s.match(/^FOR\s+([A-Z][A-Z0-9]*)\s*=\s*([\s\S]+?)\s+TO\s+([\s\S]+?)(?:\s+STEP\s+([\s\S]+))?$/i);
    if (!m) throw new BasicError("syntax");
    const v = m[1].toUpperCase();
    const start = this.num(m[2]);
    const to = this.num(m[3]);
    const step = m[4] !== undefined ? this.num(m[4]) : 1;
    this.vars.set(v, start);
    this.fors = this.fors.filter((f) => f.v !== v);
    if (this.direct) return;
    this.fors.push({ v, to, step, li: this.pc.li, si: this.pc.si });
  }

  private doNext(rest: string) {
    const names = rest ? rest.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean) : [""];
    for (const name of names) {
      const f = name ? [...this.fors].reverse().find((x) => x.v === name) : this.fors[this.fors.length - 1];
      if (!f) throw new BasicError("next without for");
      const cur = this.vars.get(f.v);
      const v = (typeof cur === "number" ? cur : 0) + f.step;
      this.vars.set(f.v, v);
      const more = f.step === 0 || (f.step > 0 && v <= f.to) || (f.step < 0 && v >= f.to);
      if (more) { this.pc = { li: f.li, si: f.si }; return; }
      this.fors.splice(this.fors.indexOf(f), 1);
    }
  }

  private doRead(rest: string) {
    const names = rest.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean);
    if (!names.length) throw new BasicError("syntax");
    if (!this.data.length) this.rebuild();
    for (const name of names) {
      if (!/^[A-Z][A-Z0-9]*\$?$/.test(name)) throw new BasicError("syntax");
      if (this.dataPtr >= this.data.length) throw new BasicError("out of data");
      const v = this.data[this.dataPtr++].v;
      if (name.endsWith("$")) this.vars.set(name, typeof v === "string" ? v : fmtNum(v));
      else {
        if (typeof v !== "number") throw new BasicError("type mismatch");
        this.vars.set(name, v);
      }
    }
  }

  private doInput(rest: string) {
    let prompt = "";
    let vars = rest.trim();
    const qm = vars.match(/^"([^"]*)"\s*[;,]\s*(.*)$/);
    if (qm) { prompt = qm[1]; vars = qm[2]; }
    const names = vars.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean);
    if (!names.length || names.some((n) => !/^[A-Z][A-Z0-9]*\$?$/.test(n))) throw new BasicError("syntax");
    this.inputWait = { names, index: 0, prompt };
    this.waiting = true;
    this.host.print((prompt ? prompt : "") + "? ", false);
  }

  private doPrint(args: string) {
    let toks: Tok[];
    try { toks = lex(args); } catch (e) { if (e instanceof BasicError) throw e; throw new BasicError("syntax"); }
    const pieces: { expr: Tok[]; sep: string }[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i <= toks.length; i++) {
      const t = toks[i];
      if (t && t.t === "op" && t.v === "(") depth++;
      if (t && t.t === "op" && t.v === ")") depth--;
      if (!t || (depth === 0 && t.t === "op" && (t.v === ";" || t.v === ","))) {
        pieces.push({ expr: toks.slice(start, i), sep: t ? t.v : "" });
        start = i + 1;
      }
    }
    let out = "";
    let trailing = false;
    let cleared = false;
    const flush = (nl: boolean) => {
      this.printed = (this.printed + out).slice(-2000);
      this.host.print(out, nl);
      out = "";
    };
    const emit = (text: string) => {
      if (text.includes("\x0c")) {
        const parts = text.split("\x0c");
        parts.forEach((p, i) => {
          if (i > 0) { if (out) flush(false); this.host.clear(); cleared = true; }
          out += p;
        });
      } else out += text;
    };
    for (const p of pieces) {
      if (!p.expr.length && p.sep === "" && pieces.length > 1) continue;
      if (p.expr.length) {
        const v = this.evalToks(p.expr);
        if (typeof v === "number") emit(this.dialect.name === "c64" ? (v >= 0 ? " " : "") + fmtNum(v) + " " : fmtNum(v));
        else emit(v);
      }
      if (p.sep === ",") out += " ".repeat(10 - (out.length % 10) || 10);
      trailing = p.sep === ";" || p.sep === ",";
    }
    if (!out && cleared && !trailing) return;
    flush(!trailing);
  }

  private truthy(v: Val) { return typeof v === "string" ? v.length > 0 : v !== 0; }

  num(src: string): number {
    const v = this.eval(src);
    if (typeof v !== "number" || !Number.isFinite(v)) throw new BasicError(typeof v === "number" ? "overflow" : "type mismatch");
    return v;
  }

  eval(src: string): Val { return this.evalToks(lex(src)); }

  private evalToks(toks: Tok[]): Val {
    let i = 0;
    const isOp = (v: string) => { const t = toks[i]; return !!t && (t.t === "op" || t.t === "id") && t.v === v; };
    const expect = (v: string) => { if (!isOp(v)) throw new BasicError("syntax"); i++; };
    const asNum = (v: Val) => { if (typeof v !== "number") throw new BasicError("type mismatch"); return v; };
    const asStr = (v: Val) => { if (typeof v !== "string") throw new BasicError("type mismatch"); return v; };
    const orE = (): Val => {
      let a = andE();
      while (isOp("OR")) {
        i++;
        const b = andE();
        if (this.dialect.name === "c64") a = i16(asNum(a)) | i16(asNum(b));
        else a = (this.truthy(a) || this.truthy(b)) ? 1 : 0;
      }
      return a;
    };
    const andE = (): Val => {
      let a = notE();
      while (isOp("AND")) {
        i++;
        const b = notE();
        if (this.dialect.name === "c64") a = i16(asNum(a)) & i16(asNum(b));
        else a = (this.truthy(a) && this.truthy(b)) ? 1 : 0;
      }
      return a;
    };
    const notE = (): Val => {
      if (isOp("NOT")) {
        i++;
        const v = notE();
        if (this.dialect.name === "c64") {
          let x = (~i16(asNum(v))) & 0xffff;
          if (x >= 0x8000) x -= 0x10000;
          return x;
        }
        return this.truthy(v) ? 0 : 1;
      }
      return cmp();
    };
    const cmp = (): Val => {
      let a = add();
      for (;;) {
        const t = toks[i];
        if (!t || t.t !== "op" || !["=", "<>", "<", ">", "<=", ">="].includes(t.v)) return a;
        i++;
        const b = add();
        if (typeof a !== typeof b) throw new BasicError("type mismatch");
        const yes = this.dialect.name === "c64" ? -1 : 1;
        const r = t.v === "=" ? a === b : t.v === "<>" ? a !== b : t.v === "<" ? a < b : t.v === ">" ? a > b : t.v === "<=" ? a <= b : a >= b;
        a = r ? yes : 0;
      }
    };
    const add = (): Val => {
      let a = mul();
      while (isOp("+") || isOp("-")) {
        const op = toks[i++].v;
        const b = mul();
        if (op === "+") {
          if (typeof a === "string" || typeof b === "string") {
            if (typeof a !== "string" || typeof b !== "string") throw new BasicError("type mismatch");
            a = a + b;
          } else a = a + b;
        } else {
          a = asNum(a) - asNum(b);
        }
      }
      return a;
    };
    const mul = (): Val => {
      let a = pow();
      while (isOp("*") || isOp("/")) {
        const op = toks[i++].v;
        const b = pow();
        const av = asNum(a);
        const bv = asNum(b);
        if (op === "/" && bv === 0) throw new BasicError("division by zero");
        a = op === "*" ? av * bv : av / bv;
        if (typeof a === "number" && !Number.isFinite(a)) throw new BasicError("overflow");
      }
      return a;
    };
    const pow = (): Val => {
      let a = unary();
      while (isOp("^") || isOp("↑")) {
        i++;
        const b = unary();
        a = Math.pow(asNum(a), asNum(b));
        if (!Number.isFinite(a)) throw new BasicError("overflow");
      }
      return a;
    };
    const unary = (): Val => {
      if (isOp("-")) { i++; return -asNum(unary()); }
      if (isOp("+")) { i++; return unary(); }
      return atom();
    };
    const atom = (): Val => {
      const t = toks[i++];
      if (!t) throw new BasicError("syntax");
      if (t.t === "num" || t.t === "str") return t.v;
      if (t.t === "op" && t.v === "(") { const v = orE(); expect(")"); return v; }
      if (t.t === "id") {
        const args = (): Val[] => {
          const got: Val[] = [];
          if (!isOp("(")) return got;
          i++;
          if (!isOp(")")) {
            got.push(orE());
            while (isOp(",")) { i++; got.push(orE()); }
          }
          expect(")");
          return got;
        };
        const fn = this.fn(t.v);
        if (fn) return fn(args());
        if (t.v === "TI") return Math.floor(performance.now() / 16.67);
        return this.vars.get(t.v) ?? (t.v.endsWith("$") ? "" : 0);
      }
      throw new BasicError("syntax");
    };
    const v = orE();
    if (i < toks.length) throw new BasicError("syntax");
    return v;
  }

  private fn(name: string): ((args: Val[]) => Val) | null {
    const num1 = (args: Val[]) => {
      if (args.length < 1) throw new BasicError("syntax");
      if (typeof args[0] !== "number") throw new BasicError("type mismatch");
      return args[0];
    };
    const str1 = (args: Val[]) => {
      if (args.length < 1) throw new BasicError("syntax");
      if (typeof args[0] !== "string") throw new BasicError("type mismatch");
      return args[0];
    };
    const map: Record<string, (args: Val[]) => Val> = {
      RND: (args) => {
        const x = args.length ? num1(args) : 1;
        if (x < 0) {
          const s = Math.sin(x) * 9999;
          this.rnd = s - Math.floor(s);
        } else if (x > 0) this.rnd = Math.random();
        return this.rnd;
      },
      INT: (args) => Math.floor(num1(args)),
      ABS: (args) => Math.abs(num1(args)),
      SGN: (args) => Math.sign(num1(args)),
      SQR: (args) => { const x = num1(args); if (x < 0) throw new BasicError("illegal quantity"); return Math.sqrt(x); },
      SIN: (args) => Math.sin(num1(args)),
      COS: (args) => Math.cos(num1(args)),
      LEN: (args) => str1(args).length,
      ASC: (args) => { const s = str1(args); if (!s.length) throw new BasicError("illegal quantity"); return s.charCodeAt(0); },
      VAL: (args) => { const m = str1(args).trim().match(/^[+-]?(\d+(\.\d*)?|\.\d+)/); return m ? parseFloat(m[0]) : 0; },
      "CHR$": (args) => {
        const n = Math.floor(num1(args));
        if (n < 0 || n > 255) throw new BasicError("illegal quantity");
        return this.host.chr ? this.host.chr(n) : String.fromCharCode(n);
      },
      "STR$": (args) => {
        const n = num1(args);
        return (this.dialect.name === "c64" && n >= 0 ? " " : "") + fmtNum(n);
      },
      "LEFT$": (args) => {
        const s = str1(args);
        if (args.length < 2 || typeof args[1] !== "number") throw new BasicError("syntax");
        if (args[1] < 0) throw new BasicError("illegal quantity");
        return s.slice(0, args[1]);
      },
      "RIGHT$": (args) => {
        const s = str1(args);
        if (args.length < 2 || typeof args[1] !== "number") throw new BasicError("syntax");
        if (args[1] < 0) throw new BasicError("illegal quantity");
        return args[1] === 0 ? "" : s.slice(-args[1]);
      },
      "MID$": (args) => {
        const s = str1(args);
        if (args.length < 2 || typeof args[1] !== "number") throw new BasicError("syntax");
        if (args[1] < 1) throw new BasicError("illegal quantity");
        const n = args.length >= 3 ? args[2] : undefined;
        if (n !== undefined && (typeof n !== "number" || n < 0)) throw new BasicError("illegal quantity");
        return s.substr(args[1] - 1, n === undefined ? undefined : n);
      },
      PEEK: () => 0,
      FRE: () => 38911,
    };
    return map[name] ?? null;
  }
}

function splitArgs(s: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  let depth = 0;
  for (const ch of s) {
    if (ch === '"') q = !q;
    if (!q && ch === "(") depth++;
    if (!q && ch === ")") depth--;
    if (ch === "," && !q && depth === 0) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
