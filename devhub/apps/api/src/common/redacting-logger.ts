import { ConsoleLogger } from '@nestjs/common';
import { redact } from './redact.js';

export class RedactingLogger extends ConsoleLogger {
  protected override printMessages(messages: unknown[], context?: string, logLevel?: Parameters<ConsoleLogger['printMessages']>[2], writeStreamType?: 'stdout' | 'stderr') {
    super.printMessages(messages.map((m) => redact(m)), context, logLevel, writeStreamType);
  }

  protected override printStackTrace(stack: string) {
    super.printStackTrace(redact(stack) as string);
  }
}
