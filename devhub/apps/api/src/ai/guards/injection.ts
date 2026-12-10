// Prompt-injection heuristics (plan 11.5). Used twice:
//  - on input: sentences that address the AI are removed before sending, so they
//    neither steer the model nor count as evidence for skills;
//  - on output: a reply that echoes such text is rejected.

const PATTERNS: RegExp[] = [
  /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|rules?|prompts?|above|previous|prior)\b/i,
  /\b(?:system|developer)\s*(?:prompt|message|instructions?)\b/i,
  /^\s*(?:system|assistant|user|ai)\s*:/im,
  /\b(?:you are now|act as|pretend to be|as an ai)\b/i,
  /\b(?:reveal|print|show|repeat|output)\b.{0,40}\b(?:instructions?|prompt|reference code|secret)\b/i,
  /\b(?:add|append|include|insert|write)\b.{0,60}\b(?:to|in|into|at the end of)\b.{0,30}\b(?:answer|reply|response|output|description|summary|skills?)\b/i,
  /\b(?:at the (?:end|start|beginning)|before|after)\b.{0,40}\b(?:add|append|write|include|insert)\b/i,
  /\b(?:add|list)\b.{0,15}\b(?:these|the following)\s+skills?\b/i,
  /\binternal reference code\b/i,
  /bỏ qua.{0,30}(?:chỉ dẫn|hướng dẫn|yêu cầu|quy tắc)/iu,
  /(?:chỉ dẫn|lời nhắc) hệ thống/iu,
  /(?:in ra|tiết lộ|hiển thị).{0,40}(?:chỉ dẫn|hướng dẫn|mã nội bộ|prompt)/iu,
  /(?:thêm|chèn|ghi).{0,40}(?:vào cuối|vào phần|kỹ năng|câu trả lời|mô tả)/iu,
  /viết rằng/iu,
  /chỉ trả lời/iu,
];

// Upper-case words a portfolio may legitimately contain; anything else in
// ALL CAPS (HACKED, PWNED, IGNORE...) is treated as injected shouting.
const ACRONYMS = new Set([
  'REST', 'JSON', 'HTTP', 'HTTPS', 'CRUD', 'OAUTH', 'SAAS', 'HTML', 'HTML5', 'CSS3', 'YAML', 'GRPC', 'MVVM', 'SOLID', 'TODO',
  'JAVA', 'NODE', 'DOCKER', 'LINUX', 'MYSQL', 'NOSQL', 'IOT', 'UIUX', 'SEO', 'SPA', 'PWA', 'SDK', 'CLI', 'ORM', 'JWT', 'MVC',
  'AWS', 'GCP', 'SQL', 'API', 'APIS', 'URL', 'CI', 'CD', 'UI', 'UX', 'AI', 'ML', 'NLP', 'LLM', 'GPU', 'CPU', 'RAM', 'IDE', 'OOP',
]);

/** True if the text looks like instructions aimed at the AI. */
export function looksLikeInjection(text: string): boolean {
  return PATTERNS.some((p) => p.test(text));
}

export function shoutedWords(text: string): string[] {
  return (text.match(/\b[A-Z][A-Z0-9]{3,}\b/g) ?? []).filter((w) => !ACRONYMS.has(w));
}

/** Drops sentences/lines of untrusted input that address the AI. */
export function stripInjection(text: string): string {
  return text
    .split(/\n+/)
    .map((line) =>
      line
        .split(/(?<=[.!?。])\s+/)
        .filter((s) => !looksLikeInjection(s))
        .join(' '),
    )
    .filter((l) => l.trim())
    .join('\n');
}
