import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/auth.js';
import { Db } from '../../common/db.js';
import { AppError } from '../../common/errors.js';

@ApiTags('health')
@SkipThrottle()
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly db: Db) {}

  /** Process is up. Used by the host's health check, so a database outage does not restart the server. */
  @Get()
  live() {
    return { status: 'ok', uptime: Math.round(process.uptime()) };
  }

  /** Process and database are both usable. */
  @Get('ready')
  async ready() {
    try {
      await this.db.query('select 1');
    } catch {
      throw new AppError(503, 'database_unavailable');
    }
    return { status: 'ready' };
  }
}
