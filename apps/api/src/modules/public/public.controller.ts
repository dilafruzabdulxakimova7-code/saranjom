import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PublicCleaner, Testimonial } from '@saranjom/shared';
import { Public } from '../../common/auth.js';
import { Db } from '../../common/db.js';
import { shortName } from './short-name.js';

/** What visitors may see without signing in: only what each person agreed to publish. */
@ApiTags('public')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly db: Db) {}

  @Get('cleaners')
  async cleaners(): Promise<PublicCleaner[]> {
    const rows = await this.db.query<PublicCleaner>(
      `select p.full_name as name, c.experience_years as "experienceYears", c.rating_avg as "ratingAvg", c.rating_count as "ratingCount",
         (select count(*) from public.bookings b where b.cleaner_id = c.user_id and b.status = 'completed') as "completedJobs"
       from public.cleaner_profiles c
       join public.profiles p on p.id = c.user_id and p.role = 'cleaner' and not p.is_blocked
       where c.show_publicly
       order by c.rating_avg desc, c.rating_count desc limit 8`,
    );
    return rows.map((r) => ({ ...r, name: shortName(r.name) }));
  }

  @Get('testimonials')
  async testimonials(): Promise<Testimonial[]> {
    const rows = await this.db.query<Testimonial>(
      `select p.full_name as name, r.rating, r.comment
       from public.reviews r join public.profiles p on p.id = r.customer_id
       where r.publish_consent and r.is_featured and not r.is_hidden and r.comment is not null
       order by r.created_at desc limit 6`,
    );
    return rows.map((r) => ({ ...r, name: shortName(r.name) }));
  }
}
