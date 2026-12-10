import { makeCatalog, s } from "./shared";

const done = [
  s("s1000-boot", "Colour Desk", "Switch on and reach the colour menu.", "System"),
  s("s1000-dos", "The Prompt", "Leave the menu for the DOS-style prompt.", "DOS"),
  s("s1000-dir", "What's on C:", "List a directory from the prompt.", "DOS"),
  s("s1000-ver", "Which DOS", "Ask the prompt for its version.", "DOS"),
  s("s1000-help", "The Card", "Read the prompt's help.", "DOS"),
  s("s1000-basic", "Ok", "Start BASIC from the colour menu.", "BASIC"),
  s("s1000-hello", "Hello, Sixteen", "PRINT a greeting from BASIC.", "BASIC"),
  s("s1000-run", "It Runs", "Type a three-line program and RUN it.", "BASIC"),
  s("s1000-color", "Sixteen Ways", "Change the screen colour from BASIC.", "BASIC"),
  s("s1000-break", "Break", "Stop a running BASIC program.", "BASIC"),
  s("s1000-edit", "In the Editor", "Open the text editor from the menu.", "Editor"),
  s("s1000-edit-save", "Saved", "Save a file from the text editor.", "Editor"),
  s("s1000-menu", "Back to the Menu", "Return to the colour menu from the prompt.", "DOS"),
  s("ph-pad", "First Lily", "Reach one home spot in Pond Hop.", "Pond Hop"),
  s("ph-full", "Pond Cleared", "Fill all five home spots in Pond Hop.", "Pond Hop"),
  s("ph-careful", "Dry Feet", "Fill all five homes in Pond Hop without falling in the water.", "Pond Hop"),
];
export const S1000_SECRETS = makeCatalog("silicon-1000", done);
