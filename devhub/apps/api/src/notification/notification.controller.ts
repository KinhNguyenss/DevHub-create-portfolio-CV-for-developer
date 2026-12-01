import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { markNotificationsSchema, type NotificationList } from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { parseBody } from '../common/validate.js';
import { NotificationService } from './notification.service.js';

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationController {
  constructor(@Inject(NotificationService) private readonly notifications: NotificationService) {}

  /** Polled by the bell every minute, so it skips the global rate limit. */
  @SkipThrottle()
  @Get()
  list(@CurrentUser() user: Principal): Promise<NotificationList> {
    return this.notifications.list(user.id);
  }

  @Post('read')
  @HttpCode(200)
  read(@CurrentUser() user: Principal, @Body() body: unknown): Promise<NotificationList> {
    return this.notifications.markRead(user.id, parseBody(markNotificationsSchema, body).ids);
  }
}
