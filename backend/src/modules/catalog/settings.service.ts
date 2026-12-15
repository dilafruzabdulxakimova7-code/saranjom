import { Injectable } from '@nestjs/common';
import type { BookingRulesConfig } from '@saranjom/shared';
import { Db } from '../../common/db.js';

@Injectable()
export class SettingsService {
  constructor(private readonly db: Db) {}

  private async value<T>(key: string, fallback: T): Promise<T> {
    const row = await this.db.one<{ value: T }>('select value from public.system_settings where key = $1', [key]);
    return row?.value ?? fallback;
  }

  bookingRules(): Promise<BookingRulesConfig> {
    return this.value('booking', { minLeadHours: 3, maxDaysAhead: 60, workStartHour: 8, workEndHour: 20, freeCancelHours: 12 });
  }

  async commissionPercent(): Promise<number> {
    return (await this.value('commission', { percent: 20 })).percent;
  }
}
