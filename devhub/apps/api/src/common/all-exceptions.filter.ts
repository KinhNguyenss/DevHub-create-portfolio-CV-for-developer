import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
}

const GENERIC_MESSAGES: Record<number, string> = {
  400: 'Yêu cầu không hợp lệ',
  401: 'Chưa đăng nhập',
  403: 'Không có quyền truy cập',
  404: 'Không tìm thấy',
  409: 'Dữ liệu bị xung đột',
  413: 'Dữ liệu gửi lên quá lớn (ảnh tối đa 5 MB)',
  429: 'Quá nhiều yêu cầu, vui lòng thử lại sau',
  500: 'Đã có lỗi xảy ra, vui lòng thử lại sau',
};

// Only our own HttpExceptions may carry a message to the client; anything else
// (DB, AI provider, network) could contain internals and gets a generic 500.
export function toErrorBody(exception: unknown): ErrorBody {
  if (exception instanceof HttpException) {
    const statusCode = exception.getStatus();
    const res = exception.getResponse();
    const raw = typeof res === 'string' ? res : (res as { message?: unknown }).message;
    const message = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw.join('; ') : (GENERIC_MESSAGES[statusCode] ?? 'Lỗi');
    // 413 comes from body parsers and multer with English text; always answer in Vietnamese.
    // 5xx text is hidden, except a 503 we raised ourselves with a Vietnamese message
    // ("GitHub/Cloudinary is unavailable"): useful to the user and free of internals.
    const ownUnavailable = statusCode === 503 && /[^ -~]/.test(message);
    const safe = statusCode >= 500 && !ownUnavailable ? GENERIC_MESSAGES[500] : statusCode === 413 ? GENERIC_MESSAGES[413] : message;
    return { statusCode, error: HttpStatus[statusCode] ?? 'ERROR', message: safe };
  }
  return { statusCode: 500, error: 'INTERNAL_SERVER_ERROR', message: GENERIC_MESSAGES[500] };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const body = toErrorBody(exception);
    if (body.statusCode >= 500) this.logger.error(exception instanceof Error ? exception.stack ?? exception.message : String(exception));
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }
}
