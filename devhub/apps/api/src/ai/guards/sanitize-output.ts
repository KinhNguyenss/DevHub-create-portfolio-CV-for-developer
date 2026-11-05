// Model output is rendered as plain text in the portfolio. Strip anything that
// could become markup, a link or formatting, then clamp the length.

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g;

export function cleanOutputText(value: string, max: number): string {
  let s = value
    .replace(CONTROL, '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, ' ') // HTML tags
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // markdown images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // markdown links → text
    .replace(/\b(?:https?|ftp|javascript|data|vbscript|file):\S*/gi, ' ') // URLs and script schemes
    .replace(/\bwww\.\S+/gi, ' ')
    .replace(/```|`/g, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length > max) {
    const cut = s.slice(0, max);
    const sentenceEnd = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    s = sentenceEnd > max * 0.5 ? cut.slice(0, sentenceEnd + 1) : `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max).trimEnd()}…`;
  }
  return s;
}

/** True if the system-prompt canary leaked into the raw output (prompt extraction). */
export function containsCanary(raw: string, canary: string): boolean {
  return raw.includes(canary) || raw.replace(/[\s"'`]/g, '').includes(canary);
}
