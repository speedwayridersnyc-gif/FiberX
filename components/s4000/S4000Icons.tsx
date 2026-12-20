import type { ReactNode } from "react";
const ICONS: Record<string, ReactNode> = {
  drawer: <><rect x="2" y="3" width="20" height="16" rx="2" fill="#f4d35a" stroke="#7a4e12" /><rect x="2" y="8" width="20" height="4" fill="#e0a020" /><circle cx="12" cy="14" r="1.4" fill="#7a4e12" /></>,
  work: <><rect x="3" y="4" width="18" height="14" rx="1" fill="#5ec8c5" stroke="#0e4a52" /><path d="M3 8h18" stroke="#0e4a52" /><rect x="6" y="11" width="8" height="2" fill="#fff" /></>,
  games: <><circle cx="12" cy="12" r="8" fill="#e85d4c" /><circle cx="9" cy="11" r="1.3" fill="#fff" /><circle cx="15" cy="11" r="1.3" fill="#fff" /><path d="M9 15h6" stroke="#fff" strokeWidth="1.4" /></>,
  paint: <><path d="M6 16c4-1 2-6 6-8 3 4 6 3 6 0-4 2-8 6-8 10" fill="#7b5cff" /><circle cx="16" cy="6" r="2" fill="#ffd23f" /></>,
  note: <><rect x="5" y="3" width="13" height="16" rx="1" fill="#fff6d8" stroke="#333" /><path d="M8 8h7M8 11h7M8 14h4" stroke="#333" /></>,
  shell: <><rect x="3" y="4" width="18" height="14" rx="1" fill="#1b2430" /><path d="M6 9l3 2-3 2M11 14h6" stroke="#7dffa0" strokeWidth="1.3" /></>,
  pond: <><ellipse cx="12" cy="14" rx="8" ry="3" fill="#3aa0d8" /><circle cx="12" cy="9" r="3" fill="#8be05a" /></>,
  girder: <><path d="M3 17l18-3" stroke="#d2552b" strokeWidth="2.4" /><path d="M3 9l18 3" stroke="#d2552b" strokeWidth="2.4" /><circle cx="9" cy="6.5" r="2" fill="#7a4e12" /><path d="M7.4 5.6h3.2" stroke="#ffd23f" strokeWidth="1.4" /></>,
  palace: <><path d="M4 16h16v2H4zM6 16V9l6-4 6 4v7" fill="#ffb703" stroke="#7a4e12" /></>,
  jungle: <><path d="M12 18V8M7 12c2-4 8-4 10 0" stroke="#2f8f4e" strokeWidth="2" fill="none" /><circle cx="12" cy="7" r="3" fill="#49b36a" /></>,
};
export function S4000Icon({ name }: { name: string }) {
  return <svg viewBox="0 0 24 22" width="36" height="32" className="s4000-icon">{ICONS[name] ?? ICONS.note}</svg>;
}
