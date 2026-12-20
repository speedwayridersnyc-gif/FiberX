import Link from "next/link";
import { MuseumMark } from "./MuseumMark";

/** The way back to the museum's front page from any exhibit or game. Rendered as a real button so it can't be missed. */
export function BackToHall({ label = "Exit to Main Page" }: { label?: string }) {
  return (
    <Link href="/" className="back-link" aria-label="Exit to the main page">
      <span className="back-link-arrow" aria-hidden>←</span>
      <MuseumMark size={16} mono />
      <span className="back-link-text">{label}</span>
      <span className="back-link-short" aria-hidden>Main Page</span>
    </Link>
  );
}
