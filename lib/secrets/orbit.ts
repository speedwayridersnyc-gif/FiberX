import { makeCatalog, s } from "./shared";

const done = [
  s("orbit-boot", "Objects on the Desk", "Switch on the object desktop.", "System"),
  s("orbit-launch", "The Strip", "Open something from the launch strip.", "Desktop"),
  s("orbit-folder", "A Folder", "Open the Work folder.", "Desktop"),
  s("orbit-windows", "Stacked", "Keep four windows open.", "Desktop"),
  s("orbit-cmd", "Command Window", "Open the command window.", "Command"),
  s("orbit-ver", "What Year", "Ask the command window for its version.", "Command"),
  s("orbit-dir", "List It", "List the folder from the command window.", "Command"),
  s("orbit-ed-save", "Pages Saved", "Save a document in the editor.", "Pages"),
  s("orbit-ed-print", "Printed", "Print from the editor.", "Pages"),
  s("orbit-paint", "Three Paints", "Use three colours in the paint program.", "Paint"),
  s("orbit-shade", "The Shade", "Click the desktop background.", "Desktop"),
  s("orbit-games", "Launch a Game", "Start a game from the Games folder.", "Games"),
  s("ph-pad", "First Lily", "Reach one home spot in Pond Hop.", "Pond Hop"),
  s("ph-full", "Pond Cleared", "Fill all five home spots in Pond Hop.", "Pond Hop"),
  s("ph-careful", "Dry Feet", "Fill all five homes in Pond Hop without falling in the water.", "Pond Hop"),
];
export const ORBIT_SECRETS = makeCatalog("silicon-orbit", done);
