// Fixed dictionary of technologies the skill list may contain (in addition to
// repo languages and topics). Aliases are matched case-insensitively as whole tokens.

const ENTRIES: Array<[canonical: string, ...aliases: string[]]> = [
  ['JavaScript', 'javascript', 'js', 'ecmascript'],
  ['TypeScript', 'typescript', 'ts'],
  ['Python', 'python'],
  ['Java', 'java'],
  ['Go', 'golang'],
  ['Rust', 'rust'],
  ['C', 'c'],
  ['C++', 'c++', 'cpp'],
  ['C#', 'c#', 'csharp'],
  ['PHP', 'php'],
  ['Ruby', 'ruby'],
  ['Kotlin', 'kotlin'],
  ['Swift', 'swift'],
  ['Dart', 'dart'],
  ['Scala', 'scala'],
  ['Elixir', 'elixir'],
  ['Haskell', 'haskell'],
  ['Lua', 'lua'],
  ['Shell', 'shell', 'bash', 'zsh'],
  ['SQL', 'sql'],
  ['HTML', 'html', 'html5'],
  ['CSS', 'css', 'css3'],
  ['Sass', 'sass', 'scss'],
  ['React', 'react', 'reactjs', 'react.js'],
  ['Next.js', 'next.js', 'nextjs'],
  ['Vue', 'vue', 'vuejs', 'vue.js'],
  ['Nuxt', 'nuxt', 'nuxtjs', 'nuxt.js'],
  ['Angular', 'angular'],
  ['Svelte', 'svelte', 'sveltekit'],
  ['Node.js', 'node.js', 'nodejs', 'node'],
  ['Express', 'express', 'expressjs', 'express.js'],
  ['NestJS', 'nestjs', 'nest.js'],
  ['Django', 'django'],
  ['Flask', 'flask'],
  ['FastAPI', 'fastapi'],
  ['Spring Boot', 'spring boot', 'spring-boot', 'springboot', 'spring'],
  ['Laravel', 'laravel'],
  ['Ruby on Rails', 'rails', 'ruby on rails'],
  ['.NET', '.net', 'dotnet', 'asp.net'],
  ['Flutter', 'flutter'],
  ['React Native', 'react native', 'react-native'],
  ['Tailwind CSS', 'tailwind', 'tailwindcss', 'tailwind css'],
  ['Bootstrap', 'bootstrap'],
  ['Redux', 'redux'],
  ['GraphQL', 'graphql'],
  ['gRPC', 'grpc'],
  ['PostgreSQL', 'postgresql', 'postgres'],
  ['MySQL', 'mysql'],
  ['MongoDB', 'mongodb', 'mongo'],
  ['Redis', 'redis'],
  ['SQLite', 'sqlite'],
  ['Prisma', 'prisma'],
  ['Docker', 'docker', 'dockerfile', 'docker-compose'],
  ['Kubernetes', 'kubernetes', 'k8s'],
  ['Terraform', 'terraform'],
  ['AWS', 'aws', 'amazon web services'],
  ['Google Cloud', 'gcp', 'google cloud'],
  ['Azure', 'azure'],
  ['Firebase', 'firebase'],
  ['Supabase', 'supabase'],
  ['Git', 'git'],
  ['GitHub Actions', 'github actions', 'github-actions'],
  ['Linux', 'linux'],
  ['Nginx', 'nginx'],
  ['Kafka', 'kafka'],
  ['RabbitMQ', 'rabbitmq'],
  ['Elasticsearch', 'elasticsearch'],
  ['TensorFlow', 'tensorflow'],
  ['PyTorch', 'pytorch'],
  ['scikit-learn', 'scikit-learn', 'sklearn'],
  ['Pandas', 'pandas'],
  ['NumPy', 'numpy'],
  ['OpenCV', 'opencv'],
  ['Jest', 'jest'],
  ['Vitest', 'vitest'],
  ['Cypress', 'cypress'],
  ['Playwright', 'playwright'],
  ['Webpack', 'webpack'],
  ['Vite', 'vite'],
  ['Electron', 'electron'],
  ['Unity', 'unity'],
  ['Solidity', 'solidity'],
  ['WebSocket', 'websocket', 'websockets'],
  ['Socket.IO', 'socket.io', 'socketio'],
  ['Three.js', 'three.js', 'threejs'],
  ['D3.js', 'd3', 'd3.js'],
  ['Jupyter Notebook', 'jupyter notebook', 'jupyter'],
];

// Very short or common-word aliases count only when they are the whole value
// (a repo language or topic), never when found inside free text.
const EXACT_ONLY = new Set(['c', 'js', 'ts', 'node', 'go', 'git', 'unity', 'express', 'spring', 'swift', 'rust', 'dart', 'java', 'ruby', 'shell', 'vite', 'jest', 'd3', 'mongo', 'electron', 'flask', 'scala', 'lua']);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ALIAS_TO_CANONICAL = new Map<string, string>();
for (const [canonical, ...aliases] of ENTRIES) {
  for (const a of [canonical.toLowerCase(), ...aliases]) ALIAS_TO_CANONICAL.set(a, canonical);
}

const TEXT_PATTERNS: Array<[RegExp, string]> = ENTRIES.flatMap(([canonical, ...aliases]) =>
  [...new Set([canonical.toLowerCase(), ...aliases])]
    .filter((a) => !EXACT_ONLY.has(a))
    .map((a): [RegExp, string] => [new RegExp(`(?<![\\p{L}\\p{N}_.#+-])${escape(a)}(?![\\p{L}\\p{N}_#+]|\\.[\\p{L}])`, 'iu'), canonical]),
);

/** Canonical name for a whole value ("nodejs" → "Node.js"), or null if unknown. */
export function canonicalTech(value: string): string | null {
  return ALIAS_TO_CANONICAL.get(value.trim().toLowerCase()) ?? null;
}

/** Technologies mentioned anywhere in free text. */
export function techsInText(text: string): Set<string> {
  const found = new Set<string>();
  for (const [re, canonical] of TEXT_PATTERNS) if (re.test(text)) found.add(canonical);
  return found;
}
