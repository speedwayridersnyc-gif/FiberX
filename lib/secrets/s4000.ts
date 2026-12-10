import { makeCatalog, s } from "./shared";

const done = [
  s("s4000-boot", "Power Tower", "Switch on the 32-bit tower.", "System"),
  s("s4000-drawer", "Open a Drawer", "Open the Work drawer.", "Desktop"),
  s("s4000-windows", "Many Windows", "Keep four windows open at once.", "Desktop"),
  s("s4000-depth", "Send It Back", "Send a window behind the others five times.", "Desktop"),
  s("s4000-paint", "Eight Colours", "Paint with eight different colours.", "Pigment"),
  s("s4000-corner", "Corner Mark", "Put a mark in the top-left corner of the canvas.", "Pigment"),
  s("s4000-ed-save", "Filed Away", "Save a note from the text editor.", "Notes"),
  s("s4000-ed-print", "On Paper", "Print from the text editor.", "Notes"),
  s("s4000-shell", "Ask the Shell", "Open the shell and type help.", "Shell"),
  s("s4000-avail", "How Much Memory", "Ask the shell how much memory is free.", "Shell"),
  s("s4000-guru", "Quiet Room", "Ask the shell to meditate.", "Shell"),
  s("s4000-pattern", "Backdrop", "Click the patterned desktop itself.", "Desktop"),
  s("s4000-games", "The Shelf", "Open the Games drawer.", "Games"),
  s("ph-pad", "First Lily", "Reach one home spot in Pond Hop.", "Pond Hop"),
  s("ph-full", "Pond Cleared", "Fill all five home spots in Pond Hop.", "Pond Hop"),
  s("ph-careful", "Dry Feet", "Fill all five homes in Pond Hop without falling in the water.", "Pond Hop"),
];
export const S4000_SECRETS = makeCatalog("silicon-4000", done);
