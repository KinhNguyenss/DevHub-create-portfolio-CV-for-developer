import { readFileSync } from 'node:fs';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_TEMPLATES, PORTFOLIO_TEMPLATES, updateTemplateSchema } from '@devhub/shared-types';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TemplateService, toTemplateDto } from './template.service.js';

const row = (over: Record<string, unknown> = {}) => ({
  id: '00000000-0000-4000-8000-000000000001',
  key: 'terminal',
  name: 'Classic Terminal',
  type: 'portfolio',
  style: 'terminal',
  previewImageUrl: null,
  layoutConfig: {},
  tagline: 'x',
  categories: ['Developer'],
  isActive: true,
  sortOrder: 1,
  createdAt: new Date('2026-12-10T00:00:00Z'),
  updatedAt: new Date('2026-12-12T00:00:00Z'),
  ...over,
});

function service(prisma: Record<string, unknown>) {
  return new TemplateService(prisma as unknown as PrismaService);
}

describe('TemplateService (FR-TPL-02)', () => {
  it('maps rows and drops categories the code does not know', () => {
    expect(toTemplateDto(row({ categories: ['Developer', 'Đã bỏ'] }) as never)).toEqual({
      key: 'terminal',
      name: 'Classic Terminal',
      tagline: 'x',
      categories: ['Developer'],
      isActive: true,
      sortOrder: 1,
      updatedAt: '2026-12-12T00:00:00.000Z',
    });
  });

  it('lists only templates the code can render', async () => {
    const findMany = vi.fn().mockResolvedValue([row(), row({ key: 'legacy-layout' })]);
    const list = await service({ template: { findMany } }).listActive();
    expect(list.map((t) => t.key)).toEqual(['terminal']);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { type: 'portfolio', isActive: true } }));
  });

  it('seeds missing templates without touching existing rows, and never blocks start-up', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 0 });
    await service({ template: { createMany } }).onApplicationBootstrap();
    expect(createMany).toHaveBeenCalledWith(expect.objectContaining({ skipDuplicates: true }));
    expect(createMany.mock.calls[0]![0].data.map((d: { key: string }) => d.key)).toEqual([...PORTFOLIO_TEMPLATES]);

    await expect(service({ template: { createMany: vi.fn().mockRejectedValue(new Error('db down')) } }).onApplicationBootstrap()).resolves.toBeUndefined();
  });

  it('refuses to hide the default template and unknown keys', async () => {
    const findUnique = vi.fn().mockResolvedValue(row({ key: 'dev-dark' }));
    await expect(service({ template: { findUnique } }).update('admin', 'dev-dark', { isActive: false })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service({ template: { findUnique: vi.fn().mockResolvedValue(null) } }).update('admin', 'swiss', { name: 'Ab' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates and writes an audit log entry in one transaction', async () => {
    const updated = row({ isActive: false });
    const update = vi.fn().mockReturnValue('u');
    const create = vi.fn().mockReturnValue('l');
    const $transaction = vi.fn().mockResolvedValue([updated, {}]);
    const dto = await service({ template: { findUnique: vi.fn().mockResolvedValue(row()), update }, moderationLog: { create }, $transaction }).update('admin-1', 'terminal', { isActive: false });
    expect(dto.isActive).toBe(false);
    expect($transaction).toHaveBeenCalledWith(['u', 'l']);
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ adminId: 'admin-1', action: 'update_template', targetType: 'template', targetLabel: 'terminal' }) });
  });

  it('blocks new portfolios on hidden templates only', async () => {
    const svc = (isActive: boolean | null) => service({ template: { findUnique: vi.fn().mockResolvedValue(isActive === null ? null : { isActive }) } });
    await expect(svc(false).assertSelectable('bento')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc(true).assertSelectable('bento')).resolves.toBeUndefined();
    await expect(svc(null).assertSelectable('bento')).resolves.toBeUndefined();
  });

  it('validates admin input', () => {
    expect(updateTemplateSchema.safeParse({}).success).toBe(false);
    expect(updateTemplateSchema.safeParse({ categories: [] }).success).toBe(false);
    expect(updateTemplateSchema.safeParse({ categories: ['Developer', 'Developer'] }).success).toBe(false);
    expect(updateTemplateSchema.safeParse({ sortOrder: -1 }).success).toBe(false);
    expect(updateTemplateSchema.safeParse({ name: 'A' }).success).toBe(false);
    expect(updateTemplateSchema.safeParse({ name: 'Mới', categories: ['Tối giản'], isActive: false, sortOrder: 3 }).success).toBe(true);
  });

  it('the backfill migration uses exactly the built-in catalogue values', () => {
    const sql = readFileSync(new URL('../../prisma/migrations/20261212090100_template_catalogue_backfill/migration.sql', import.meta.url), 'utf8');
    for (const t of DEFAULT_TEMPLATES) {
      const cats = t.categories.map((c) => `'${c}'`).join(', ');
      expect(sql).toContain(`('${t.key}', '${t.tagline}', ARRAY[${cats}]::TEXT[], ${t.sortOrder})`);
    }
  });
});
