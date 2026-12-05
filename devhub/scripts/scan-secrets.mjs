// Scans for leaked keys. Prints file and rule name only, never the match.
//   node scripts/scan-secrets.mjs --dir apps/web/.next/static   (built bundle)
//   node scripts/scan-secrets.mjs --staged                      (pre-commit)
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RULES = [
  ['google-api-key', /AIza[0-9A-Za-z_-]{30,}/],
  ['google-ai-key', /\bAQ\.[0-9A-Za-z_-]{40,}/],
  ['groq-key', /gsk_[0-9A-Za-z]{30,}/],
  ['github-token', /\b(ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{40,}/],
  ['resend-key', /\bre_[0-9A-Za-z_]{20,}/],
  ['postgres-url-with-password', /postgres(?:ql)?:\/\/[^:\s/'"]+:(?!PASSWORD@|pw-not-real@)[^@\s'"]{6,}@/],
  ['cloudinary-url', /cloudinary:\/\/\d+:[0-9A-Za-z_-]{20,}@/],
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

// Files that hold deliberately fake values for tests and docs.
const ALLOW = [/\.env\.example$/, /\.spec\.ts$/, /scan-secrets\.mjs$/, /package-lock\.json$/];

function scanText(file, text) {
  if (ALLOW.some((re) => re.test(file.replace(/\\/g, '/')))) return [];
  return RULES.filter(([, re]) => re.test(text)).map(([name]) => `${file}: ${name}`);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const [mode, arg] = process.argv.slice(2);
let findings = [];
if (mode === '--dir') {
  for (const f of walk(arg)) findings.push(...scanText(f, readFileSync(f, 'utf8')));
} else if (mode === '--staged') {
  const files = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  for (const f of files) {
    const blob = execFileSync('git', ['show', `:${f}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    findings.push(...scanText(f, blob));
  }
} else {
  console.error('usage: scan-secrets.mjs --dir <path> | --staged');
  process.exit(2);
}

if (findings.length) {
  console.error('Possible secrets found:\n' + findings.map((f) => '  ' + f).join('\n'));
  process.exit(1);
}
console.log('No secrets found.');
