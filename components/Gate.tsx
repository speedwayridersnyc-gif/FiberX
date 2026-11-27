"use client";
import React from "react";
import { useUnlock } from "@/lib/unlock";
import { MACHINES, MachineInfo } from "@/lib/machines";
import { BackToHall } from "./BackToHall";
import { MachineArt } from "./MachineArt";

/** Shows the exhibit when it is free or the museum is unlocked; otherwise a one-time unlock offer. */
export function Gate({ m, children }: { m: MachineInfo; children: React.ReactNode }) {
  const u = useUnlock();
  if (!u.locked(m.id)) return <>{children}</>;
  const playable = MACHINES.filter((x) => x.status === "playable").length;
  return (
    <main className="hall soon-page">
      <BackToHall />
      <div className="soon-card unlock-card">
        <div className="exhibit-stage big"><MachineArt m={m} /></div>
        <div className="plaque-year">{m.year} · {m.maker}</div>
        <h1 className="plaque-name">{m.name}</h1>
        <p className="plaque-blurb">{m.blurb}</p>
        <div className="unlock-offer">
          <h2>Unlock the whole museum</h2>
          <p>One purchase switches on all {playable} machines, and every machine added later. Pay once. No subscription, no ads.</p>
          <button className="btn btn-brass unlock-buy" onClick={u.buy} disabled={!!u.busy}>{u.busy === "buy" ? "Opening the App Store…" : `Unlock everything · ${u.price}`}</button>
          <button className="btn btn-ghost" onClick={u.restore} disabled={!!u.busy}>{u.busy === "restore" ? "Checking…" : "Restore purchase"}</button>
          {u.note && <p className="unlock-note" role="status">{u.note}</p>}
        </div>
      </div>
    </main>
  );
}

/** Shelf badge: "Free" or a lock, shown only where the museum is gated. */
export function LockBadge({ id }: { id: string }) {
  const u = useUnlock();
  if (!u.gated || u.owned) return null;
  return u.locked(id) ? <span className="badge badge-lock">🔒 Unlock</span> : <span className="badge badge-free">Free</span>;
}
