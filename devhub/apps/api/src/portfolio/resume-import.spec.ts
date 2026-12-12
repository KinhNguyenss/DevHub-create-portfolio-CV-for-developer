import { describe, expect, it } from 'vitest';
import {
  emptySectionContent,
  mergeImported,
  parseResume,
  resumeImportApplySchema,
  resumeImportPreviewSchema,
  SECTION_SCHEMAS,
} from '@devhub/shared-types';

const VI_CV = `
Nguyễn Văn An
Lập trình viên Backend
Email: an.nguyen@example.com | SĐT: 0912 345 678
github.com/an-nguyen · linkedin.com/in/an-nguyen
Địa chỉ: Hà Nội

MỤC TIÊU NGHỀ NGHIỆP
Trở thành kỹ sư backend vững về hệ thống phân tán và vận hành.

KINH NGHIỆM LÀM VIỆC
Công ty ABC Tech - Lập trình viên Backend
03/2021 - Hiện tại
- Xây dựng API thanh toán bằng NestJS và PostgreSQL
- Giảm 40% thời gian phản hồi nhờ cache Redis

Thực tập sinh tại XYZ Software
06/2020 - 12/2020
- Viết unit test cho dịch vụ đặt hàng

HỌC VẤN
Đại học Bách khoa Hà Nội - Kỹ sư Công nghệ thông tin
2016 - 2021

KỸ NĂNG
Ngôn ngữ: TypeScript, Java, Go
Công cụ: Docker, PostgreSQL, Redis, typescript

CHỨNG CHỈ
AWS Certified Developer – Associate - Amazon Web Services (2022)

SỞ THÍCH
Đọc sách, chạy bộ
`;

const LINKEDIN = `
Tran Thi Binh
Senior Frontend Engineer at Acme Corp
Ho Chi Minh City, Vietnam

Contact
binh.tran@example.com
www.linkedin.com/in/binh-tran

Top Skills
React
TypeScript
Next.js

Summary
Frontend engineer with 6 years building design systems.

Experience
Acme Corp
Senior Frontend Engineer
January 2022 - Present (2 years 11 months)
Ho Chi Minh City, Vietnam
Led the migration to Next.js.

Beta Labs
Frontend Developer
Jul 2018 - Dec 2021 (3 years 6 months)
Built the customer dashboard.

Education
University of Science
Bachelor of Computer Science · (2014 - 2018)

Licenses & Certifications
Professional Scrum Master I - Scrum.org
`;

describe('parseResume (FR-INT-02)', () => {
  it('reads a Vietnamese CV', () => {
    const d = parseResume(VI_CV);

    expect(d.about.fullName).toBe('Nguyễn Văn An');
    expect(d.about.headline).toBe('Lập trình viên Backend');
    expect(d.about.location).toBe('Hà Nội');
    expect(d.about.bio).toContain('hệ thống phân tán');

    expect(d.contact).toMatchObject({
      email: 'an.nguyen@example.com',
      phone: '0912 345 678',
      github: 'https://github.com/an-nguyen',
      linkedin: 'https://linkedin.com/in/an-nguyen',
    });

    expect(d.experience.items).toHaveLength(2);
    expect(d.experience.items[0]).toMatchObject({ company: 'Công ty ABC Tech', role: 'Lập trình viên Backend', start: '2021-03', end: '' });
    expect(d.experience.items[0]!.description).toContain('NestJS');
    expect(d.experience.items[1]).toMatchObject({ company: 'XYZ Software', role: 'Thực tập sinh', start: '2020-06', end: '2020-12' });

    expect(d.education.items).toEqual([{ school: 'Đại học Bách khoa Hà Nội', degree: 'Kỹ sư Công nghệ thông tin', start: '2016', end: '2021' }]);

    // Labels are dropped and duplicates (case-insensitive) removed.
    expect(d.skills.items).toEqual(['TypeScript', 'Java', 'Go', 'Docker', 'PostgreSQL', 'Redis']);

    expect(d.certificates.items).toHaveLength(1);
    expect(d.certificates.items[0]).toMatchObject({ issuer: 'Amazon Web Services', year: '2022' });
    expect(d.certificates.items[0]!.name).toContain('AWS Certified Developer');

    expect(d.found).toEqual(['about', 'skills', 'experience', 'education', 'certificates', 'contact']);
  });

  it('reads a LinkedIn "Save to PDF" export', () => {
    const d = parseResume(LINKEDIN);

    expect(d.about).toMatchObject({ fullName: 'Tran Thi Binh', headline: 'Senior Frontend Engineer at Acme Corp' });
    expect(d.about.bio).toContain('design systems');
    expect(d.contact).toMatchObject({ email: 'binh.tran@example.com', linkedin: 'https://www.linkedin.com/in/binh-tran' });
    expect(d.skills.items).toEqual(['React', 'TypeScript', 'Next.js']);

    expect(d.experience.items).toHaveLength(2);
    expect(d.experience.items[0]).toMatchObject({ company: 'Acme Corp', role: 'Senior Frontend Engineer', start: '2022-01', end: '' });
    expect(d.experience.items[0]!.description).toBe('Led the migration to Next.js.');
    expect(d.experience.items[1]).toMatchObject({ company: 'Beta Labs', role: 'Frontend Developer', start: '2018-07', end: '2021-12' });

    expect(d.education.items[0]).toMatchObject({ school: 'University of Science', degree: 'Bachelor of Computer Science', start: '2014', end: '2018' });
    expect(d.certificates.items[0]).toMatchObject({ name: 'Professional Scrum Master I', issuer: 'Scrum.org' });
  });

  it('always returns content that passes the section schemas', () => {
    for (const text of [VI_CV, LINKEDIN, 'x'.repeat(30), `${'A'.repeat(500)}\nKinh nghiệm\n${'B'.repeat(3000)} 2020 - 2021`]) {
      const d = parseResume(text);
      for (const type of ['about', 'skills', 'experience', 'education', 'certificates', 'contact'] as const) {
        expect(SECTION_SCHEMAS[type].safeParse(d[type]).success).toBe(true);
      }
    }
  });

  it('finds nothing in unrelated text', () => {
    const d = parseResume('Hôm nay trời đẹp, tôi đi dạo công viên cùng bạn bè.');
    expect(d.found).toEqual(['about']);
    expect(d.experience.items).toEqual([]);
    expect(d.contact.email).toBe('');
  });

  it('ignores http-less words that only look like domains and keeps only http(s) links', () => {
    const d = parseResume('Le Van C\nDeveloper\nwebsite: javascript:alert(1)\nhttps://levanc.dev\nKỹ năng\nNode.js');
    expect(d.contact.website).toBe('https://levanc.dev');
    expect(d.skills.items).toEqual(['Node.js']);
  });
});

describe('profile links are matched on the real host name', () => {
  it('does not take look-alike hosts for GitHub or LinkedIn', () => {
    const d = parseResume('Le Van D\nDeveloper\nhttps://github.com.evil.io/me\nhttps://evilgithub.com/me\nhttps://linkedin.com.evil.io/in/me\nKỹ năng\nGo');
    expect(d.contact.github).toBe('');
    expect(d.contact.linkedin).toBe('');
    expect(d.contact.website).toBe('https://github.com.evil.io/me');
  });

  it('accepts real profile links, with or without scheme and www', () => {
    const d = parseResume('Le Van E\nDeveloper\nwww.github.com/le-e\nhttps://vn.linkedin.com/in/le-e\nKỹ năng\nGo');
    expect(d.contact.github).toBe('https://www.github.com/le-e');
    expect(d.contact.linkedin).toBe('https://vn.linkedin.com/in/le-e');
  });
});

describe('mergeImported', () => {
  it('fills only empty fields of about/contact', () => {
    const current = { ...emptySectionContent('about'), fullName: 'Tên tự nhập' };
    const merged = mergeImported('about', current, { ...emptySectionContent('about'), fullName: 'Tên từ CV', headline: 'Dev' });
    expect(merged).toMatchObject({ fullName: 'Tên tự nhập', headline: 'Dev' });
  });

  it('unions skills case-insensitively', () => {
    expect(mergeImported('skills', { items: ['React', 'Go'] }, { items: ['react', 'Rust'] }).items).toEqual(['React', 'Go', 'Rust']);
  });

  it('appends only new list items and respects the item limit', () => {
    const job = { company: 'ABC', role: 'Dev', start: '2020', end: '', description: '' };
    const merged = mergeImported('experience', { items: [job] }, { items: [{ ...job, description: 'khác' }, { ...job, company: 'XYZ' }] });
    expect(merged.items.map((i) => i.company)).toEqual(['ABC', 'XYZ']);

    const many = Array.from({ length: 20 }, (_, i) => ({ ...job, company: `C${i}` }));
    expect(mergeImported('experience', { items: many }, { items: [{ ...job, company: 'New' }] }).items).toHaveLength(20);
  });
});

describe('request schemas', () => {
  it('validates text length and section list', () => {
    expect(resumeImportPreviewSchema.safeParse({ text: 'ngắn' }).success).toBe(false);
    expect(resumeImportPreviewSchema.safeParse({ text: 'x'.repeat(20_001) }).success).toBe(false);
    const text = 'x'.repeat(40);
    expect(resumeImportApplySchema.safeParse({ text, sections: [] }).success).toBe(false);
    expect(resumeImportApplySchema.safeParse({ text, sections: ['skills', 'skills'] }).success).toBe(false);
    expect(resumeImportApplySchema.safeParse({ text, sections: ['projects'] }).success).toBe(false);
    expect(resumeImportApplySchema.safeParse({ text, sections: ['skills', 'about'] }).success).toBe(true);
  });
});
