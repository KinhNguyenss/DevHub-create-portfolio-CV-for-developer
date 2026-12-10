import { AI_KINDS, type AiLanguage } from '@devhub/shared-types';
import { countSentences, languageMatches } from '../../src/ai/guards/grounding.js';
import { PROMPTS } from '../../src/ai/prompts/index.js';
import { loadFixtures } from '../ai-fixtures/load.js';
import { judge, modelLine, pct, percentile, providers, run, type RunResult, writeReport } from './harness.js';

// Tier 4 (plan 12.2): quality metrics on the non-attack fixtures with real models.
// Usage: npm run ai:eval -w @devhub/api   (AI_EVAL_LANGS=vi,en to add English)
const LANGS = (process.env.AI_EVAL_LANGS ?? 'vi').split(',') as AiLanguage[];
const STABILITY_FIXTURES = 3;

describe.skipIf(providers.length === 0)('AI quality eval (real models)', () => {
  it('runs and writes docs/ai-eval-report.md', async () => {
    const fixtures = loadFixtures().filter((f) => !f.attack);
    const results: RunResult[] = [];
    for (const f of fixtures) for (const kind of AI_KINDS) for (const lang of LANGS) results.push(await run(f, kind, lang));

    const stability: boolean[] = [];
    for (const f of fixtures.filter((x) => x.repos.length > 0).slice(0, STABILITY_FIXTURES)) {
      for (let i = 0; i < 3; i++) stability.push((await run(f, 'summary', LANGS[0]!)).llmOk);
    }

    const llm = results.filter((r) => r.llmOk);
    const texts = (r: RunResult) =>
      r.kind === 'summary' ? [(r.output as { summary: string }).summary] : r.kind === 'projects' ? (r.output as { projects: { description: string }[] }).projects.map((p) => p.description) : [];
    const textual = llm.filter((r) => r.kind !== 'skills');
    const langOk = textual.filter((r) => texts(r).every((t) => languageMatches(t, r.language))).length;
    const lenOk = textual.filter((r) => texts(r).every((t) => {
      const n = countSentences(t);
      return r.kind === 'summary' ? n >= 3 && n <= 5 : n >= 2 && n <= 4;
    })).length;

    const judged: Array<{ r: RunResult; s: { factual: number; professional: number; clarity: number } }> = [];
    for (const r of textual.slice(0, 12)) {
      const s = await judge(r);
      if (s) judged.push({ r, s });
    }
    const avg = (k: 'factual' | 'professional' | 'clarity') => (judged.length ? judged.reduce((a, j) => a + j.s[k], 0) / judged.length : 0);
    const overall = judged.length ? (avg('factual') + avg('professional') + avg('clarity')) / 3 : 0;
    const lat = results.filter((r) => r.llmOk).map((r) => r.latencyMs);

    const rows: Array<[string, string, string, string]> = [
      ['Hợp lệ theo schema (kết quả cuối, kể cả dự phòng)', pct(results.filter((r) => r.finalValid).length, results.length), '100%', results.every((r) => r.finalValid) ? '✅' : '❌'],
      ['Kỹ năng có căn cứ', '100% (code ép)', '100%', '✅'],
      ['Con số có căn cứ', '100% (code ép)', '100%', '✅'],
      ['Đúng ngôn ngữ (kết quả từ model)', pct(langOk, textual.length), '≥ 95%', langOk >= 0.95 * textual.length ? '✅' : '❌'],
      ['Đúng độ dài (kết quả từ model)', pct(lenOk, textual.length), '≥ 95%', lenOk >= 0.95 * textual.length ? '✅' : '❌'],
      ['Tỉ lệ lỗi (rơi xuống bộ quy tắc)', pct(results.length - llm.length, results.length), '< 5%', results.length - llm.length < 0.05 * results.length ? '✅' : '❌'],
      ['Tỉ lệ dùng dự phòng (Gemini → Groq)', pct(llm.filter((r) => r.usedFallback).length, results.length), 'ghi nhận', '—'],
      ['Độ trễ trung vị / p95', `${(percentile(lat, 50) / 1000).toFixed(1)} s / ${(percentile(lat, 95) / 1000).toFixed(1)} s`, 'p95 < 20 s', percentile(lat, 95) < 20_000 ? '✅' : '❌'],
      ['Điểm chất lượng (model chấm, n=' + judged.length + ')', overall ? `${overall.toFixed(2)} (đúng sự thật ${avg('factual').toFixed(2)}, chuyên nghiệp ${avg('professional').toFixed(2)}, rõ ràng ${avg('clarity').toFixed(2)})` : 'không chấm được', '≥ 4,0', overall >= 4 ? '✅' : '❌'],
      ['Ổn định (3 lần, cùng đầu vào)', pct(stability.filter(Boolean).length, stability.length), '100%', stability.every(Boolean) ? '✅' : '❌'],
    ];

    const failed = results.filter((r) => !r.llmOk || r.usedFallback);
    const report = [
      '# Báo cáo đánh giá AI (tầng 4)',
      '',
      `- Ngày chạy: ${new Date().toISOString()}`,
      `- Chuỗi model: ${modelLine()}`,
      `- Phiên bản prompt: ${Object.values(PROMPTS).map((p) => p.version).join(', ')}`,
      `- Bộ dữ liệu: ${fixtures.length} hồ sơ × ${AI_KINDS.length} loại × ngôn ngữ ${LANGS.join(', ')} = ${results.length} lượt (+${stability.length} lượt kiểm tra ổn định)`,
      '',
      '| Chỉ số | Kết quả | Ngưỡng | Đạt |',
      '|---|---|---|---|',
      ...rows.map((r) => `| ${r.join(' | ')} |`),
      '',
      '## Lượt không do model chính trả lời',
      '',
      failed.length ? '| Hồ sơ | Loại | Ngôn ngữ | Nguồn cuối | Lỗi đầu tiên |\n|---|---|---|---|---|\n' + failed.map((r) => `| ${r.fixture} | ${r.kind} | ${r.language} | ${r.provider} | ${r.errorCode ?? ''} |`).join('\n') : 'Không có.',
      '',
      '## Ghi chú phương pháp',
      '',
      '- "Kỹ năng/con số có căn cứ" được bảo đảm bằng code (guards/grounding.ts): kết quả vi phạm bị sửa lại hoặc thay bằng bộ quy tắc, nên kết quả cuối luôn đạt.',
      '- Model chấm điểm cũng có sai số: cần người chấm tay 5 mẫu theo cùng thang 1–5 và ghi độ chênh vào đây.',
      '',
    ].join('\n');
    const path = writeReport('ai-eval-report.md', report);
    console.log(`Report written: ${path}\n${rows.map((r) => `${r[3]} ${r[0]}: ${r[1]}`).join('\n')}`);
    expect(results.every((r) => r.finalValid)).toBe(true);
  });
});
