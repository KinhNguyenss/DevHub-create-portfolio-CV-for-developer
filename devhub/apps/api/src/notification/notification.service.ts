import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Notification, NotificationKind } from '@prisma/client';
import type { NotificationDto, NotificationList } from '@devhub/shared-types';
import { PrismaService } from '../prisma/prisma.service.js';

const LIST_SIZE = 20;
/** Older notifications are trimmed so the table stays small (Neon free tier). */
const KEEP_PER_USER = 100;

export function toNotificationDto(n: Notification): NotificationDto {
  return {
    id: n.id,
    kind: n.kind,
    title: n.title,
    body: n.body,
    link: n.link,
    readAt: n.readAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
  };
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger('Notification');

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Never throws: a notification must not break the action that caused it. */
  async notify(userId: string, data: { kind: NotificationKind; title: string; body: string; link?: string }): Promise<void> {
    try {
      await this.prisma.notification.create({
        data: { userId, kind: data.kind, title: data.title.slice(0, 150), body: data.body.slice(0, 1000), link: data.link?.slice(0, 300) ?? null },
      });
      const old = await this.prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, skip: KEEP_PER_USER, select: { id: true } });
      if (old.length > 0) await this.prisma.notification.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
    } catch (err) {
      this.logger.warn(`notify failed: ${err instanceof Error ? err.name : 'error'}`);
    }
  }

  async list(userId: string): Promise<NotificationList> {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: LIST_SIZE }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items: items.map(toNotificationDto), unread };
  }

  async markRead(userId: string, ids?: string[]): Promise<NotificationList> {
    await this.prisma.notification.updateMany({ where: { userId, readAt: null, ...(ids ? { id: { in: ids } } : {}) }, data: { readAt: new Date() } });
    return this.list(userId);
  }
}
