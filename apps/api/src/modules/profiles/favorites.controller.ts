import { Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../../common/auth.js';
import { Db } from '../../common/db.js';
import { notFound } from '../../common/errors.js';

/** Services a customer marked, identified by slug. */
@ApiTags('profile')
@ApiBearerAuth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly db: Db) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const rows = await this.db.query<{ slug: string }>(
      `select s.slug from public.favorite_services f join public.services s on s.id = f.service_id
       where f.user_id = $1 and s.is_active order by f.created_at desc`,
      [user.id],
    );
    return rows.map((r) => r.slug);
  }

  @Put(':slug')
  @HttpCode(204)
  async add(@CurrentUser() user: AuthUser, @Param('slug') slug: string) {
    const service = await this.db.one<{ id: string }>('select id from public.services where slug = $1 and is_active', [slug]);
    if (!service) throw notFound();
    await this.db.query('insert into public.favorite_services (user_id, service_id) values ($1, $2) on conflict do nothing', [user.id, service.id]);
  }

  @Delete(':slug')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('slug') slug: string) {
    await this.db.query(
      'delete from public.favorite_services where user_id = $1 and service_id = (select id from public.services where slug = $2)',
      [user.id, slug],
    );
  }
}
