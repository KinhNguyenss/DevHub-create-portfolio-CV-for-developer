// READMEs are untrusted input that later goes to an LLM: keep only short prose,
// and remove anything that looks like contact details or credentials.

export const README_EXCERPT_MAX = 2000;

const SECRET_PATTERNS: RegExp[] = [
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{16,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\bgsk_[A-Za-z0-9]{20,}\b/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bre_[A-Za-z0-9_]{20,}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, // JWT
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b[A-Fa-f0-9]{40,}\b/g, // long hex (tokens, hashes)
  /\b[A-Za-z0-9+/]{48,}={0,2}(?![A-Za-z0-9+/=])/g, // long base64 blobs
];

export function redactSensitive(text: string): string {
  let out = text
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi, '$1') // credentials in URLs
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]');
  for (const p of SECRET_PATTERNS) out = out.replace(p, '[redacted]');
  // Phone numbers: +84 912 345 678, 0912-345-678, (028) 3822 1234 …
  return out.replace(/(?<![\w.])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{2,4}(?:[\s.-]?\d{3,4}){2,3}(?!\w|\.\d)/g, (m) =>
    m.replace(/\D/g, '').length >= 9 ? '[phone]' : m,
  );
}

/**
 * Repeats a removal until the text stops changing, so removing one match can never
 * leave a new one behind (e.g. "<!<!---->--" or "<scr<b>ipt>"). Stray angle brackets
 * are dropped at the end, so no partial comment or tag survives.
 */
function stripUntilStable(text: string, pattern: RegExp, replacement: string): string {
  let prev: string;
  do {
    prev = text;
    text = text.replace(pattern, replacement);
  } while (text !== prev);
  return text;
}

export function sanitizeReadme(markdown: string, max = README_EXCERPT_MAX): string {
  let text = stripUntilStable(markdown.replace(/\r\n?/g, '\n'), /<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, '') // code blocks
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '') // linked badges
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ''); // images
  text = stripUntilStable(text, /<[^<>]*>/g, ' ') // HTML tags
    .replace(/[<>]/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // links → text
    .replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, '') // reference links
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/[*_`]{1,3}([^*_`\n]+)[*_`]{1,3}/g, '$1')
    .replace(/&nbsp;|&#160;/g, ' ');
  text = redactSensitive(text)
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.8 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
