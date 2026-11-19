import { z } from 'zod';
import {
  certificatesContentSchema,
  contactContentSchema,
  educationContentSchema,
  experienceContentSchema,
  PORTFOLIO_LIMITS as L,
  projectsContentSchema,
  skillsContentSchema,
} from './portfolio.js';

// FR-CV-02: personal info, objective, skills, experience, education, projects,
// certificates, awards. Item shapes are shared with the portfolio so that
// "sync from portfolio" (FR-CV-03) is a plain copy.

const text = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`).optional().default('');

export const cvPersonalSchema = z.object({
  fullName: text(L.name),
  headline: text(L.headline),
  location: text(L.shortText),
  ...contactContentSchema.shape,
});

export const cvAwardSchema = z.object({
  name: z.string().trim().min(1, 'Nhập tên giải thưởng').max(L.shortText),
  issuer: text(L.shortText),
  year: text(7),
});

export const cvContentSchema = z.object({
  personal: cvPersonalSchema.default(cvPersonalSchema.parse({})),
  objective: text(1200),
  skills: skillsContentSchema.shape.items,
  experience: experienceContentSchema.shape.items,
  education: educationContentSchema.shape.items,
  projects: projectsContentSchema.shape.items,
  certificates: certificatesContentSchema.shape.items,
  awards: z.array(cvAwardSchema).max(L.maxItems, `Tối đa ${L.maxItems} mục`).default([]),
});
export type CvContent = z.infer<typeof cvContentSchema>;

export function emptyCvContent(): CvContent {
  return cvContentSchema.parse({});
}

/** Parts that "sync from portfolio" may overwrite. Personal info and objective are copied only into an empty CV. */
export const CV_SYNC_PARTS = ['skills', 'experience', 'education', 'projects', 'certificates'] as const;
export type CvSyncPart = (typeof CV_SYNC_PARTS)[number];

const isoDate = z.iso.datetime({ offset: true, message: 'Thiếu phiên bản dữ liệu' });

export const createCvSchema = z.object({
  title: z.string().trim().min(1, 'Nhập tên CV').max(150).default('CV của tôi'),
  /** Pre-fill from this portfolio (FR-CV-03). */
  portfolioId: z.uuid('Portfolio không hợp lệ').optional(),
});
export type CreateCvRequest = z.input<typeof createCvSchema>;

export const updateCvSchema = z.object({
  updatedAt: isoDate,
  title: z.string().trim().min(1, 'Nhập tên CV').max(150).optional(),
  content: z.unknown().optional(),
});
export type UpdateCvRequest = z.infer<typeof updateCvSchema>;

export const syncCvSchema = z.object({
  updatedAt: isoDate,
  portfolioId: z.uuid('Portfolio không hợp lệ'),
  parts: z.array(z.enum(CV_SYNC_PARTS)).min(1, 'Chọn ít nhất một mục').default([...CV_SYNC_PARTS]),
});
export type SyncCvRequest = z.input<typeof syncCvSchema>;

export interface CvSummaryDto {
  id: string;
  title: string;
  lastExportedAt: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface CvDto extends CvSummaryDto {
  content: CvContent;
}

// ---------- ATS keyword hints (FR-CV-05), no AI ----------

export const ATS_FIELDS = {
  frontend: {
    label: 'Frontend',
    keywords: ['JavaScript', 'TypeScript', 'React', 'Next.js', 'HTML', 'CSS', 'Tailwind CSS', 'Responsive', 'REST API', 'Git', 'Testing', 'Accessibility', 'Performance', 'Webpack', 'Vite'],
  },
  backend: {
    label: 'Backend',
    keywords: ['Node.js', 'TypeScript', 'REST API', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Docker', 'Authentication', 'Microservices', 'Unit Test', 'Git', 'CI/CD', 'Linux'],
  },
  fullstack: {
    label: 'Fullstack',
    keywords: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'REST API', 'SQL', 'PostgreSQL', 'Docker', 'Git', 'CI/CD', 'HTML', 'CSS', 'Testing', 'Cloud', 'Agile'],
  },
  mobile: {
    label: 'Mobile',
    keywords: ['Flutter', 'Dart', 'React Native', 'Kotlin', 'Swift', 'Android', 'iOS', 'REST API', 'Firebase', 'Git', 'UI/UX', 'Testing', 'App Store', 'Google Play', 'State Management'],
  },
  data: {
    label: 'Data / AI',
    keywords: ['Python', 'SQL', 'Pandas', 'NumPy', 'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'scikit-learn', 'Data Visualization', 'Statistics', 'ETL', 'Jupyter', 'Git', 'Cloud'],
  },
  devops: {
    label: 'DevOps',
    keywords: ['Linux', 'Docker', 'Kubernetes', 'CI/CD', 'GitHub Actions', 'Terraform', 'AWS', 'Monitoring', 'Nginx', 'Bash', 'Ansible', 'Prometheus', 'Grafana', 'Git', 'Networking'],
  },
} as const;
export type AtsField = keyof typeof ATS_FIELDS;

/** Lower-case, drop punctuation except + and #, so "Node.js" matches "nodejs" and "node js". */
function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9+#]+/g, '');
}

function cvText(c: CvContent): string {
  return [
    c.personal.headline,
    c.objective,
    ...c.skills,
    ...c.experience.flatMap((e) => [e.role, e.description]),
    ...c.projects.flatMap((p) => [p.name, p.description, ...p.tech]),
    ...c.certificates.map((x) => x.name),
  ].join(' \n ');
}

export interface AtsReport {
  field: AtsField;
  found: string[];
  missing: string[];
  /** 0–100 */
  score: number;
  /** Structural problems that ATS parsers commonly trip over. */
  warnings: string[];
}

export function atsReport(content: CvContent, field: AtsField): AtsReport {
  const haystack = norm(cvText(content));
  const words = new Set(cvText(content).toLowerCase().split(/[^a-z0-9+#.]+/).map(norm).filter(Boolean));
  const keywords = ATS_FIELDS[field].keywords;
  const found: string[] = [];
  const missing: string[] = [];
  for (const k of keywords) {
    const n = norm(k);
    // Short keywords ("Go", "CSS", "SQL") must match a whole word; longer ones may sit inside a phrase.
    (n.length <= 3 ? words.has(n) : haystack.includes(n)) ? found.push(k) : missing.push(k);
  }
  const warnings: string[] = [];
  const p = content.personal;
  if (!p.fullName) warnings.push('Thiếu họ tên');
  if (!p.email && !p.phone) warnings.push('Thiếu email hoặc số điện thoại để nhà tuyển dụng liên hệ');
  if (!content.objective) warnings.push('Nên có 2–4 câu mục tiêu nghề nghiệp');
  if (content.skills.length < 5) warnings.push('Nên liệt kê ít nhất 5 kỹ năng');
  if (content.experience.length === 0 && content.projects.length === 0) warnings.push('Cần ít nhất một kinh nghiệm hoặc dự án');
  if (content.experience.some((e) => !e.start)) warnings.push('Một số kinh nghiệm chưa có thời gian bắt đầu');
  return { field, found, missing, score: Math.round((found.length / keywords.length) * 100), warnings };
}
