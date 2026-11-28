"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { subscribeKeys } from "@/lib/keybus";
import { straightQuotes } from "@/lib/quotes";

export interface ConsoleColors { fg: string; bg: string; border: string }
export interface ConsoleApi {
  print: (s: string, newline?: boolean) => void;
  newline: () => void;
  /** start a fresh line only if the current line has content */
  fresh: () => void;
  clear: () => void;
  setPrompt: (p: string) => void;
  setBusy: (b: boolean) => void;
  colors: (c: Partial<ConsoleColors>) => void;
  getColors: () => ConsoleColors;
  /** run a task every frame until it returns false (or the user breaks) */
  run: (task: () => boolean, onDone?: (broken: boolean) => void) => void;
  stop: (broken?: boolean) => void;
  after: (ms: number, fn: () => void) => void;
}
export interface ConsoleView { lines: string[]; cur: string; input: string; caret: number; prompt: string; busy: boolean; colors: ConsoleColors; cursorOn: boolean }

export function useConsole(cols: number, rows: number, initial: ConsoleColors) {
  const lines = useRef<string[]>([]);
  const cur = useRef("");
  const [tick, setTick] = useState(0);
  const [input, setInput] = useState("");
  const [caret, setCaret] = useState(0);
  const [prompt, setPromptS] = useState("");
  const [busy, setBusyS] = useState(false);
  const [colors, setColors] = useState(initial);
  const colorsRef = useRef(initial);
  const task = useRef<{ fn: () => boolean; done?: (b: boolean) => void } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const dirty = useRef(false);
  const bump = () => { dirty.current = true; };

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const t = task.current;
      if (t) { let ok = false; try { ok = t.fn(); } catch { ok = false; } if (!ok && task.current === t) { task.current = null; setBusyS(false); t.done?.(false); } }
      if (dirty.current) { dirty.current = false; setTick((x) => x + 1); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); timers.current.forEach(clearTimeout); };
  }, []);

  const api = useMemo<ConsoleApi>(() => {
    const pushLine = () => { lines.current.push(cur.current); cur.current = ""; if (lines.current.length > rows) lines.current.splice(0, lines.current.length - rows); };
    const a: ConsoleApi = {
      print: (s, newline = true) => {
        for (const ch of s) {
          if (ch === "\n") { pushLine(); continue; }
          if (ch === "\x0c") { lines.current = []; cur.current = ""; continue; }
          cur.current += ch; if (cur.current.length >= cols) pushLine();
        }
        if (newline) pushLine();
        bump();
      },
      newline: () => { pushLine(); bump(); },
      fresh: () => { if (cur.current.length) { pushLine(); bump(); } },
      clear: () => { lines.current = []; cur.current = ""; bump(); },
      setPrompt: (p) => setPromptS(p),
      setBusy: (b) => setBusyS(b),
      colors: (c) => { colorsRef.current = { ...colorsRef.current, ...c }; setColors(colorsRef.current); },
      getColors: () => colorsRef.current,
      run: (fn, done) => { task.current = { fn, done }; setBusyS(true); },
      stop: (broken = true) => { const t = task.current; task.current = null; setBusyS(false); t?.done?.(broken); },
      after: (ms, fn) => { timers.current.push(setTimeout(fn, ms)); },
    };
    return a;
  }, [cols, rows]);

  const reset = useCallback(() => { task.current = null; timers.current.forEach(clearTimeout); timers.current = []; lines.current = []; cur.current = ""; setInput(""); setCaret(0); setBusyS(false); colorsRef.current = initial; setColors(initial); bump(); }, [initial]);

  const view: ConsoleView = { lines: lines.current, cur: cur.current, input, caret, prompt, busy, colors, cursorOn: true };
  void tick;
  return { api, view, input, setInput, caret, setCaret, busy, reset, isRunning: () => !!task.current };
}

/** Wires key bus input into a console: typing, Enter, Backspace, arrows, Esc = break. */
export function useConsoleKeys(opts: {
  active: boolean; busy: boolean; upper?: boolean; maxLen?: number;
  setInput: (f: (s: string) => string) => void; getInput: () => string;
  setCaret: (n: number) => void; getCaret: () => number;
  onLine: (line: string) => void; onBreak?: () => void; onKey?: (k: string) => boolean;
}) {
  const ref = useRef(opts); ref.current = opts;
  const hist = useRef<string[]>([]);
  const histAt = useRef(-1);
  useEffect(() => {
    if (!opts.active) return;
    return subscribeKeys((e) => {
      const o = ref.current;
      if (e.kind !== "down") return;
      if (o.onKey && o.onKey(e.key)) return;
      if (e.key === "Escape") { o.onBreak?.(); return; }
      if (o.busy) return;
      const max = o.maxLen ?? 120;
      const cur = () => o.getInput();
      const at = () => Math.max(0, Math.min(o.getCaret(), cur().length));
      const place = (s: string, c: number) => { o.setInput(() => s); o.setCaret(Math.max(0, Math.min(c, s.length))); };
      if (e.key === "Enter") {
        const line = straightQuotes(cur());
        if (line.trim()) { hist.current = [...hist.current.filter((h) => h !== line), line].slice(-40); histAt.current = hist.current.length; }
        place("", 0);
        o.onLine(line);
        return;
      }
      if (e.key === "Backspace") { const i = at(); if (i > 0) place(cur().slice(0, i - 1) + cur().slice(i), i - 1); return; }
      if (e.key === "Delete") { const i = at(); const s = cur(); if (i < s.length) place(s.slice(0, i) + s.slice(i + 1), i); return; }
      if (e.key === "ArrowLeft") { o.setCaret(Math.max(0, at() - 1)); return; }
      if (e.key === "ArrowRight") { o.setCaret(Math.min(cur().length, at() + 1)); return; }
      if (e.key === "Home") { o.setCaret(0); return; }
      if (e.key === "End") { o.setCaret(cur().length); return; }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        if (!hist.current.length) { o.setCaret(e.key === "ArrowUp" ? 0 : cur().length); return; }
        const next = histAt.current + (e.key === "ArrowUp" ? -1 : 1);
        if (next < 0 || next >= hist.current.length) { if (next >= hist.current.length) place("", 0); return; }
        histAt.current = next;
        place(hist.current[next], hist.current[next].length);
        return;
      }
      if (e.key.length === 1) {
        let ch = straightQuotes(e.key);
        if (o.upper) ch = ch.toUpperCase();
        const i = at();
        const s = cur();
        const next = (s.slice(0, i) + ch + s.slice(i)).slice(0, max);
        place(next, Math.min(i + ch.length, next.length));
      }
    });
  }, [opts.active]);
}
