export type MachineStatus = "playable" | "coming-soon";

export interface MachineInfo {
  id: string;
  name: string;
  subtitle: string;
  year: string;
  maker: string;
  status: MachineStatus;
  blurb: string;
  /** visual archetype used by the card illustration */
  art: "compact" | "breadbox" | "s800" | "pc" | "wedge" | "win95" | "winxp" | "laptop-black" | "gumdrop" | "clamshell" | "laptop-metal" | "tower4" | "home1000" | "orbit";
  palette: { body: string; accent: string; screen: string };
}

export const MACHINES: MachineInfo[] = [
  // Exhibit ids stay as the "silicon-*" slugs so saved secrets and existing links keep working; names are the real machines.
  { id: "silicon-classic", name: "Macintosh", subtitle: "128K compact all-in-one", year: "1984", maker: "Apple", status: "playable", art: "compact",
    blurb: "A beige all-in-one with a crisp 512×342 one-bit screen, a floppy drive and a desktop full of windows.",
    palette: { body: "#e8dcc0", accent: "#b8893b", screen: "#f4f1e6" } },
  { id: "silicon-64", name: "Commodore 64", subtitle: "8-bit breadbox home computer", year: "1982", maker: "Commodore", status: "playable", art: "breadbox",
    blurb: "The breadbox that taught a generation to type LOAD and wait.", palette: { body: "#8a7f6e", accent: "#5b6fb5", screen: "#4b4ba8" } },
  { id: "silicon-800", name: "Atari 800", subtitle: "8-bit cartridge home computer", year: "1979", maker: "Atari", status: "playable", art: "s800",
    blurb: "A walnut-trimmed 8-bit with a cartridge door on top: plug in BASIC, or a jungle adventure.", palette: { body: "#d8ccb0", accent: "#7a4a22", screen: "#1b5aa0" } },
  { id: "silicon-pc", name: "IBM PC", subtitle: "Model 5150 business desktop", year: "1981", maker: "IBM", status: "playable", art: "pc",
    blurb: "A steel-cased system unit, twin floppy drives, a buckling-spring keyboard and a blinking C:\\> prompt.", palette: { body: "#d9d3c3", accent: "#3fa37a", screen: "#0d2a1a" } },
  { id: "silicon-500", name: "Amiga 500", subtitle: "16-bit wedge home computer", year: "1987", maker: "Commodore", status: "playable", art: "wedge",
    blurb: "A keyboard-shaped computer with chiptune soul and a bouncing checkered ball.", palette: { body: "#e6e1d3", accent: "#c0472f", screen: "#2b4c9b" } },
  { id: "silicon-95", name: "Windows 95", subtitle: "32-bit desktop on a beige tower", year: "1995", maker: "Microsoft", status: "playable", art: "win95",
    blurb: "Start buttons, teal wallpapers and the sound of a dial-up modem.", palette: { body: "#cfcabb", accent: "#008080", screen: "#008080" } },
  { id: "silicon-98", name: "Windows 98", subtitle: "Web-era desktop with dial-up", year: "1998", maker: "Microsoft", status: "playable", art: "win95",
    blurb: "Quick Launch, cloud wallpaper and a modem that screams before every web page.", palette: { body: "#cfcabb", accent: "#2f6fc4", screen: "#5a95dc" } },
  { id: "silicon-gumdrop", name: "iMac G3", subtitle: "Translucent all-in-one", year: "1998", maker: "Apple", status: "playable", art: "gumdrop",
    blurb: "Candy-colored translucent plastic, a slot for CDs, no floppy drive and a famously round mouse.", palette: { body: "#2aa3a8", accent: "#bfe8ea", screen: "#1d3a5c" } },
  { id: "silicon-meadow", name: "Windows XP", subtitle: "Rolling-hills desktop", year: "2001", maker: "Microsoft", status: "playable", art: "winxp",
    blurb: "Glossy blue taskbars over a green, green hill.", palette: { body: "#2b2f36", accent: "#2f6fd6", screen: "#5aa0e6" } },
  { id: "silicon-4000", name: "Amiga 4000", subtitle: "32-bit color tower", year: "1992", maker: "Commodore", status: "playable", art: "tower4",
    blurb: "A big-box 1992 desktop with a patterned, many-color desktop: file drawers, a paint box and a text editor.", palette: { body: "#e4d7b8", accent: "#ffb703", screen: "#1a6b62" } },
  { id: "silicon-1000", name: "Tandy 1000", subtitle: "16-color home desktop", year: "1984", maker: "Tandy", status: "playable", art: "home1000",
    blurb: "A 16-color text menu, a DOS-style prompt, and a BASIC that paints in sixteen colors.", palette: { body: "#d9d0b8", accent: "#5555ff", screen: "#0000aa" } },
  { id: "silicon-orbit", name: "OS/2 Warp", subtitle: "Object desktop on an IBM PC", year: "1994", maker: "IBM", status: "playable", art: "orbit",
    blurb: "Folders on the desk, a launch strip down the side of the screen, a command window, and tools for words and pictures.", palette: { body: "#d5d0c4", accent: "#3d6cb5", screen: "#5c6b86" } },
  { id: "silicon-blackbook", name: "ThinkPad 700C", subtitle: "Black business laptop", year: "1992", maker: "IBM", status: "coming-soon", art: "laptop-black",
    blurb: "A matte black slab with a little red pointing stick.", palette: { body: "#1c1d20", accent: "#d0342c", screen: "#20324a" } },
  { id: "silicon-clamshell", name: "iBook G3", subtitle: "Clamshell portable", year: "1999", maker: "Apple", status: "coming-soon", art: "clamshell",
    blurb: "A rubbery clamshell with a carrying handle built in.", palette: { body: "#f08a24", accent: "#f3efe6", screen: "#2a4a7a" } },
  { id: "silicon-alloy", name: "PowerBook G4", subtitle: "Titanium pro laptop", year: "2001", maker: "Apple", status: "coming-soon", art: "laptop-metal",
    blurb: "A thin sheet of brushed metal that made laptops feel premium.", palette: { body: "#b9bcc2", accent: "#7f8691", screen: "#34465f" } },
];

export function getMachine(id: string) {
  return MACHINES.find((m) => m.id === id);
}

/** Old exhibit slugs (pre-rename) → current slugs; kept only so old links and saved progress keep working. */
export const LEGACY_SLUGS: Record<string, string> = {
  "macintosh": "silicon-classic", "commodore-64": "silicon-64", "atari-800": "silicon-800", "ibm-pc": "silicon-pc", "amiga-500": "silicon-500",
  "windows-95": "silicon-95", "windows-98": "silicon-98", "windows-xp": "silicon-meadow", "thinkpad": "silicon-blackbook", "imac-g3": "silicon-gumdrop", "amiga-4000": "silicon-4000", "tandy-1000": "silicon-1000", "os2-warp": "silicon-orbit", "ibook-g3": "silicon-clamshell", "powerbook-g4": "silicon-alloy",
};
