import { makeCatalog, s } from "./shared";
import { W95_SECRETS } from "./win95";

const RENAME: Record<string, string> = { "w95-boot": "Second Edition" };

/** Windows 98 keeps everything the 95 exhibit can do (same ids, separate save) and adds the web-era extras. */
export const W98_SECRETS = makeCatalog("silicon-98", [
  ...W95_SECRETS.secrets.filter((d) => d.implemented && (d.id.startsWith("w95-") || d.id.startsWith("bricks-") || d.id.startsWith("snake-"))).map((d) => (RENAME[d.id] ? { ...d, title: RENAME[d.id] } : d)),
  s("w98-browser", "Information Superhighway", "Open the web browser.", "Internet"),
  s("w98-dialup", "You've Got Dial Tone", "Connect to the Internet over the phone line.", "Internet"),
  s("w98-guestbook", "Signed, Sealed", "Sign the museum guestbook.", "Internet"),
  s("w98-webring", "Round and Round", "Visit the web ring.", "Internet"),
  s("w98-quick", "Quick Launch", "Start a program from the Quick Launch bar.", "Desktop"),
  s("w98-showdesk", "Show Desktop", "Clear every window away with one click.", "Desktop"),
  s("w98-wallpaper", "Redecorating", "Change the desktop wallpaper.", "Desktop"),
  s("w98-pipes", "Plumbing", "Start the Pipes screen saver.", "Desktop"),
], [
  s("w98-bsod", "Blue Screen", "Find the blue screen of doom.", "System"),
  s("w98-solitaire", "Card Shark", "Win a game of cards.", "Games"),
  s("w98-usb", "Plug and Pray", "Plug in a device and watch it get detected.", "System"),
]);

/** Windows XP: the 98 set under its own save, plus the tour balloon. */
export const WXP_SECRETS = makeCatalog("silicon-meadow", [
  ...W98_SECRETS.secrets.filter((d) => d.implemented && (d.id.startsWith("w95-") || d.id.startsWith("w98-") || d.id.startsWith("bricks-") || d.id.startsWith("snake-"))).map((d) => (d.id === "w95-boot" ? { ...d, title: "Bliss" } : d)),
  s("wxp-balloon", "Take a Tour", "Click the balloon that pops up by the clock.", "Desktop"),
], [
  s("wxp-pinball", "Space Cadet", "Play pinball.", "Games"),
  s("wxp-themes", "Olive Green", "Switch the colour scheme.", "Desktop"),
]);
