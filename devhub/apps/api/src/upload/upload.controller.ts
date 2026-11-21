import {
  BadRequestException,
  Controller,
  Inject,
  Logger,
  Post,
  Query,
  ServiceUnavailableException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { UPLOAD_KINDS, UPLOAD_MAX_BYTES, type UploadKind, type UploadResult } from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import type { Env } from '../config/env.js';
import { parseCloudinaryUrl, sniffImage, transformedUrl, uploadImage } from './cloudinary.js';

export const MSG = {
  noFile: 'Chưa chọn ảnh',
  tooBig: 'Ảnh tối đa 5 MB',
  badType: 'Chỉ nhận ảnh JPG, PNG hoặc WebP',
  badKind: 'Loại ảnh không hợp lệ',
  notConfigured: 'Tính năng tải ảnh chưa được cấu hình',
  failed: 'Tải ảnh thất bại. Vui lòng thử lại.',
} as const;

const TRANSFORMS: Record<UploadKind, string> = {
  avatar: 'c_fill,g_face,w_400,h_400,q_auto,f_auto',
  project: 'c_limit,w_1200,h_1200,q_auto,f_auto',
};

interface UploadedImage {
  buffer: Buffer;
  size: number;
}

/** FR-PF-03: jpg/png/webp up to 5 MB, real type checked, random file name, resized on delivery. */
@UseGuards(JwtAuthGuard)
@Controller('uploads')
export class UploadController {
  private readonly logger = new Logger('Upload');

  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('image')
  // One byte over the limit lets us answer with our own message instead of multer's.
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: UPLOAD_MAX_BYTES + 1, files: 1, fields: 0 } }))
  async image(@CurrentUser() user: Principal, @Query('kind') kind: string, @UploadedFile() file: UploadedImage | undefined): Promise<UploadResult> {
    if (!(UPLOAD_KINDS as readonly string[]).includes(kind)) throw new BadRequestException(MSG.badKind);
    if (!file?.buffer?.length) throw new BadRequestException(MSG.noFile);
    if (file.size > UPLOAD_MAX_BYTES) throw new BadRequestException(MSG.tooBig);
    const type = sniffImage(file.buffer);
    if (!type) throw new BadRequestException(MSG.badType);

    const cfg = parseCloudinaryUrl(this.config.get('CLOUDINARY_URL', { infer: true }));
    if (!cfg) throw new ServiceUnavailableException(MSG.notConfigured);
    try {
      const res = await uploadImage(cfg, file.buffer, type, `devhub/${kind}`, AbortSignal.timeout(20_000));
      this.logger.log(`user ${user.id} uploaded ${kind} (${res.bytes} bytes)`);
      return { url: transformedUrl(res.secure_url, TRANSFORMS[kind as UploadKind]), width: res.width, height: res.height, bytes: res.bytes };
    } catch (err) {
      this.logger.warn(`upload failed: ${err instanceof Error ? err.message : 'error'}`);
      throw new ServiceUnavailableException(MSG.failed);
    }
  }
}
