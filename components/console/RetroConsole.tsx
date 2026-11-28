"use client";
import type { ConsoleView } from "./useConsole";

export function RetroConsole({ view, cols, rows, fontSize, lineHeight, borderX, borderY, cursor = "block", className, children }: {
  view: ConsoleView; cols: number; rows: number; fontSize: number; lineHeight: number; borderX: number; borderY: number; cursor?: "block" | "underscore"; className?: string; children?: React.ReactNode;
}) {
  const showInput = !view.busy;
  const head = view.cur + (showInput ? view.prompt : "");
  const typed = showInput ? view.input : "";
  const caret = showInput ? Math.max(0, Math.min(view.caret ?? typed.length, typed.length)) : 0;
  const text = head + typed;
  const cursorAt = showInput ? head.length + caret : -1;
  const wrapped: string[] = [];
  for (let i = 0; i < text.length; i += cols) wrapped.push(text.slice(i, i + cols));
  if (!wrapped.length || (showInput && text.length % cols === 0)) wrapped.push("");
  const all = [...view.lines, ...wrapped];
  const visible = all.slice(-rows);
  const chunk0 = visible.length - wrapped.length;
  const cursorRow = cursorAt < 0 ? -1 : Math.floor(cursorAt / cols);
  const cursorCol = cursorAt < 0 ? -1 : cursorAt % cols;
  return (
    <div className={`rcon ${className ?? ""}`} style={{ background: view.colors.border, padding: `${borderY}px ${borderX}px`, position: "absolute", inset: 0 }}>
      <div className="rcon-text" style={{ background: view.colors.bg, color: view.colors.fg, fontSize, lineHeight: `${lineHeight}px`, width: cols * fontSize * 0.6, height: rows * lineHeight }}>
        {visible.map((l, i) => {
          const chunk = i - chunk0;
          const here = cursorAt >= 0 && chunk === cursorRow;
          const under = here ? (l[cursorCol] ?? " ") : "";
          return (
            <div key={i} className="rcon-line" style={{ height: lineHeight }}>
              {here ? <>{l.slice(0, cursorCol)}<span className={`rcon-caret ${cursor}`} style={{ background: cursor === "block" ? view.colors.fg : undefined, color: cursor === "block" ? view.colors.bg : undefined, borderBottomColor: view.colors.fg }}>{under === " " ? "\u00a0" : under}</span>{l.slice(cursorCol + (l[cursorCol] ? 1 : 0))}</> : l}
            </div>
          );
        })}
        {children}
      </div>
    </div>
  );
}
