import { BackToHall } from "@/components/BackToHall";
import { notFound } from "next/navigation";
import { MACHINES, getMachine, LEGACY_SLUGS } from "@/lib/machines";
import { LegacyRedirect } from "@/components/legacy/LegacyRedirect";
import { MachineArt } from "@/components/MachineArt";
import { ClassicExhibit } from "@/components/classic/ClassicExhibit";
import { S500Exhibit } from "@/components/s500/S500Exhibit";
import { C64Exhibit } from "@/components/machines/C64Exhibit";
import { S800Exhibit } from "@/components/machines/S800Exhibit";
import { PCExhibit } from "@/components/machines/PCExhibit";
import { W95Exhibit, W98Exhibit, WXPExhibit } from "@/components/win95/W95Exhibit";
import { G3Exhibit } from "@/components/g3/G3Exhibit";
import { S4000Exhibit } from "@/components/s4000/S4000Exhibit";
import { S1000Exhibit } from "@/components/machines/S1000Exhibit";
import { OrbitExhibit } from "@/components/orbit/OrbitExhibit";
import { Gate } from "@/components/Gate";

export function generateStaticParams() { return [...MACHINES.map((m) => ({ id: m.id })), ...Object.keys(LEGACY_SLUGS).map((id) => ({ id }))]; }
export const dynamicParams = false;

export default async function MachinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (LEGACY_SLUGS[id]) return <LegacyRedirect to={`/machine/${LEGACY_SLUGS[id]}`} />;
  const m = getMachine(id);
  if (!m) notFound();
  if (m.id === "silicon-classic") return <Gate m={m}><ClassicExhibit /></Gate>;
  if (m.id === "silicon-500") return <Gate m={m}><S500Exhibit /></Gate>;
  if (m.id === "silicon-64") return <Gate m={m}><C64Exhibit /></Gate>;
  if (m.id === "silicon-800") return <Gate m={m}><S800Exhibit /></Gate>;
  if (m.id === "silicon-pc") return <Gate m={m}><PCExhibit /></Gate>;
  if (m.id === "silicon-95") return <Gate m={m}><W95Exhibit /></Gate>;
  if (m.id === "silicon-98") return <Gate m={m}><W98Exhibit /></Gate>;
  if (m.id === "silicon-meadow") return <Gate m={m}><WXPExhibit /></Gate>;
  if (m.id === "silicon-gumdrop") return <Gate m={m}><G3Exhibit /></Gate>;
  if (m.id === "silicon-4000") return <Gate m={m}><S4000Exhibit /></Gate>;
  if (m.id === "silicon-1000") return <Gate m={m}><S1000Exhibit /></Gate>;
  if (m.id === "silicon-orbit") return <Gate m={m}><OrbitExhibit /></Gate>;
  return (
    <main className="hall soon-page">
      <BackToHall />
      <div className="soon-card">
        <div className="exhibit-stage big"><MachineArt m={m} /></div>
        <div className="plaque-year">{m.year} · {m.maker}</div>
        <h1 className="plaque-name">{m.name}</h1>
        <p className="plaque-blurb">{m.blurb}</p>
        <span className="badge badge-muted">Exhibit under restoration — coming soon</span>
      </div>
    </main>
  );
}
