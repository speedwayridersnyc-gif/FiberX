"use client";
import { useEffect, useRef, useState } from "react";
import { emitKey } from "@/lib/keybus";
import { straightQuotes } from "@/lib/quotes";

/**
 * Touch devices: summons the phone/tablet's own keyboard via a hidden textarea and forwards what is typed
 * onto the key bus, so typing works even when no hardware keyboard is attached. (KeyBridge ignores textarea
 * targets, so nothing is delivered twice.)
 */
export function DeviceKeyboard() {
  const ref = useRef<HTMLTextAreaElement>(null);
  const eaten = useRef(false);
  const [on, setOn] = useState(false);
  const tap = (key: string) => {
    const k = key.length === 1 ? straightQuotes(key) : key;
    emitKey({ key: k, kind: "down", source: "virtual" });
    emitKey({ key: k, kind: "up", source: "virtual" });
  };
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (!coarse) return;
    const focus = () => { ref.current?.focus(); setOn(true); };
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || t.closest("textarea, input, select, a")) return;
      if (t.closest(".crt, .rcon, .screen-off, .devkb-btn")) focus();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  const onBefore = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const ie = e.nativeEvent as InputEvent; e.preventDefault();
    eaten.current = true;
    if (ie.inputType === "insertText" || ie.inputType === "insertCompositionText" || ie.inputType === "insertReplacementText") for (const ch of straightQuotes(ie.data ?? "")) tap(ch);
    else if (ie.inputType === "insertLineBreak" || ie.inputType === "insertParagraph") tap("Enter");
    else if (ie.inputType.startsWith("deleteContentBackward") || ie.inputType.startsWith("deleteWordBackward")) tap("Backspace");
    else if (ie.inputType.startsWith("deleteContentForward")) tap("Delete");
  };
  const onInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (eaten.current) { eaten.current = false; el.value = ""; return; }
    const data = straightQuotes(el.value);
    el.value = "";
    for (const ch of data) tap(ch === "\n" ? "Enter" : ch);
  };
  const onKey = (e: React.KeyboardEvent) => {
    // keys that don't produce beforeinput (arrows, Esc, Tab, F-keys) on hardware keyboards paired with a tablet
    if (e.key.length > 1 && !["Backspace", "Enter", "Unidentified", "Process", "Shift", "Dead"].includes(e.key)) { e.preventDefault(); tap(e.key); }
  };
  return (
    <>
      <button className={`btn btn-ghost devkb-btn ${on ? "on" : ""}`} aria-pressed={on} title="Use this device's own keyboard"
        onClick={() => { if (on) { ref.current?.blur(); setOn(false); } else { ref.current?.focus(); setOn(true); } }}>⌨</button>
      <textarea ref={ref} className="devkb-input" aria-label="Device keyboard input" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
        inputMode="text" enterKeyHint="send" data-gramm="false" data-lpignore="true"
        onBeforeInput={onBefore} onInput={onInput} onKeyDown={onKey} onBlur={() => setOn(false)} value="" onChange={() => {}} />
    </>
  );
}
