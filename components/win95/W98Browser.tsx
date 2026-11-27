"use client";
import React, { useEffect, useRef, useState } from "react";

type Page = "home" | "machines" | "guestbook" | "webring" | "404";
const URLS: Record<Page, string> = { home: "http://www.siliconhall.museum/", machines: "http://www.siliconhall.museum/machines.htm", guestbook: "http://www.siliconhall.museum/guestbook.htm", webring: "http://www.siliconhall.museum/webring.htm", "404": "http://www.siliconhall.museum/secret.htm" };
const GB_KEY = "silicon-hall:w98-guestbook";
const DIAL = ["Dialing 555-0198…", "♪ krrrrr-eeeeee-bong-bong ♪", "Verifying user name and password…", "Logging on to the network…", "Connected at 28,800 bps"];

/** A late-90s web browser: you have to dial up first, then browse a tiny hand-made museum site. */
export function W98Browser({ unlock }: { unlock: (id: string) => void }) {
  const [conn, setConn] = useState<"idle" | "dialing" | "online">("idle");
  const [step, setStep] = useState(0);
  const [page, setPage] = useState<Page>("home");
  const [hist, setHist] = useState<Page[]>([]);
  const [entries, setEntries] = useState<{ n: string; t: string }[]>([]);
  const [name, setName] = useState(""); const [text, setText] = useState("");
  const [hits, setHits] = useState(1337);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => { try { setEntries(JSON.parse(localStorage.getItem(GB_KEY) || "[]")); } catch {} return () => timers.current.forEach(clearTimeout); }, []);
  const dial = () => {
    if (conn !== "idle") return; setConn("dialing"); setStep(0);
    DIAL.forEach((_, i) => timers.current.push(setTimeout(() => setStep(i), i * 700)));
    timers.current.push(setTimeout(() => { setConn("online"); unlock("w98-dialup"); }, DIAL.length * 700 + 300));
  };
  const go = (p: Page) => { setHist((h) => [...h, page]); setPage(p); setHits((h) => h + 1); if (p === "webring") unlock("w98-webring"); };
  const back = () => setHist((h) => { if (!h.length) return h; setPage(h[h.length - 1]); return h.slice(0, -1); });
  const sign = () => {
    if (!text.trim()) return;
    const next = [{ n: name.trim() || "Anonymous visitor", t: text.trim().slice(0, 120) }, ...entries].slice(0, 8);
    setEntries(next); setText(""); unlock("w98-guestbook");
    try { localStorage.setItem(GB_KEY, JSON.stringify(next)); } catch {}
  };
  const link = (p: Page, label: string) => <button className="w98-link" onClick={() => go(p)}>{label}</button>;
  return (
    <div className="w98-browser">
      <div className="w98-bbar">
        <button className="w95-btn" onClick={back} disabled={conn !== "online" || !hist.length}>◀ Back</button>
        <button className="w95-btn" onClick={() => conn === "online" && go("home")} disabled={conn !== "online"}>⌂ Home</button>
        <span className="w98-addr w95-sunken">{conn === "online" ? URLS[page] : "about:blank"}</span>
        <span className={`w98-throb ${conn === "dialing" ? "busy" : ""}`}>e</span>
      </div>
      <div className="w98-page w95-sunken">
        {conn === "idle" && <div className="w98-offline"><b>Not connected.</b><p>This computer reaches the Internet through a telephone line. Nobody else can use the phone while you browse.</p><button className="w95-btn" onClick={dial}>Connect…</button></div>}
        {conn === "dialing" && <div className="w98-offline"><b>Connecting to Museum Online</b>{DIAL.slice(0, step + 1).map((l) => <div key={l}>{l}</div>)}</div>}
        {conn === "online" && page === "home" && <div className="w98-site">
          <h1>★ Welcome to the Silicon Hall Home Page ★</h1>
          <div className="w98-marquee"><span>Best viewed at 640×480 in 256 colours · This site is under construction · Sign the guestbook!</span></div>
          <p>Hello and welcome to our corner of the Information Superhighway. This page was made by hand in Notepad.</p>
          <ul><li>{link("machines", "Our machines")}</li><li>{link("guestbook", "Sign the guestbook")}</li><li>{link("webring", "Retro Computing Web Ring")}</li><li>{link("404", "Secret page")}</li></ul>
          <p className="w98-counter">You are visitor number <b>{String(hits).padStart(6, "0")}</b></p>
          <p className="w98-construct">🚧 UNDER CONSTRUCTION 🚧</p>
        </div>}
        {conn === "online" && page === "machines" && <div className="w98-site"><h1>Our Machines</h1><table><tbody>
          {[["1979", "Atari 800"], ["1981", "IBM PC"], ["1982", "Commodore 64"], ["1984", "Macintosh"], ["1987", "Amiga 500"], ["1995", "Windows 95"], ["1998", "Windows 98 (you are here)"], ["1998", "iMac G3"]].map(([y, n]) => <tr key={n}><td>{y}</td><td>{n}</td></tr>)}
        </tbody></table><p>{link("home", "Back to the home page")}</p></div>}
        {conn === "online" && page === "guestbook" && <div className="w98-site"><h1>Guestbook</h1>
          <div className="w98-gbform"><input className="w95-input" placeholder="Your name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} /><input className="w95-input" placeholder="Your message" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sign()} /><button className="w95-btn" onClick={sign}>Sign</button></div>
          {entries.length === 0 ? <p><i>Nobody has signed yet. Be the first!</i></p> : entries.map((e, i) => <p key={i} className="w98-gbentry"><b>{e.n}</b> wrote: {e.t}</p>)}
          <p>{link("home", "Back to the home page")}</p></div>}
        {conn === "online" && page === "webring" && <div className="w98-site"><h1>Retro Computing Web Ring</h1><p>This site is a proud member of the Retro Computing Web Ring.</p><p>[ {link("webring", "« Previous")} | {link("webring", "Random")} | {link("webring", "Next »")} ]</p><p><i>Every site in the ring is this one. It is a small ring.</i></p><p>{link("home", "Back to the home page")}</p></div>}
        {conn === "online" && page === "404" && <div className="w98-site"><h1>HTTP 404 - File not found</h1><p>The page cannot be found. The curator may have filed it under the wrong decade.</p><p>{link("home", "Back to the home page")}</p></div>}
      </div>
      <div className="w98-status">{conn === "online" ? "Done" : conn === "dialing" ? "Opening connection…" : "Offline"}<span>{conn === "online" ? "🌐 Internet zone" : ""}</span></div>
    </div>
  );
}
