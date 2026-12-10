/** Curly / smart quotes → straight quotes, so BASIC strings can be typed on phones. */
export function straightQuotes(s: string): string {
  return s
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'");
}
