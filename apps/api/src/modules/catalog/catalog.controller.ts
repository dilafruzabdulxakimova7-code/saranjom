import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  type AreaInput, areaInputSchema, type ExtraInput, extraInputSchema, type ServiceInput, serviceInputSchema,
  type SettingsInput, settingsSchema,
} from '@saranjom/shared';
import { audit } from '../../common/audit.js';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { notFound } from '../../common/errors.js';
import { ApiZod, ZBody } from '../../common/zod.js';

type Table = 'services' | 'service_extras' | 'areas';
const snake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Admin catalog management. Items are deactivated, never deleted, so order history stays intact. */
@ApiTags('admin catalog')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin')
export class CatalogController {
  constructor(private readonly db: Db) {}

  @Get('catalog')
  async catalog() {
    const [services, extras, areas] = await Promise.all(
      (['services', 'service_extras', 'areas'] as const).map((t) => this.db.query(`select * from public.${t} order by sort, slug`)),
    );
    return { services: camelAll(services!), extras: camelAll(extras!), areas: camelAll(areas!) };
  }

  // Column names come from strict zod schemas, never from raw request keys.
  private async save(actor: AuthUser, table: Table, body: object, id?: string) {
    const columns = Object.keys(body).map(snake);
    // jsonb columns (the task list) must arrive as text, or pg would send a Postgres array.
    const values = Object.values(body).map((v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v));
    const sql = id
      ? `update public.${table} set ${columns.map((c, i) => `${c} = $${i + 2}`).join(', ')} where id = $1 returning id`
      : `insert into public.${table} (${columns.join(', ')}) values (${columns.map((_, i) => `$${i + 1}`).join(', ')}) returning id`;
    return this.db.tx(async (tx) => {
      const row = await tx.one<{ id: string }>(sql, id ? [id, ...values] : values);
      if (!row) throw notFound();
      await audit(tx, actor.id, `${table}.${id ? 'update' : 'create'}`, table, row.id, body);
      return row;
    });
  }

  @Post('services')
  @ApiZod(serviceInputSchema)
  createService(@CurrentUser() user: AuthUser, @ZBody(serviceInputSchema) body: ServiceInput) {
    return this.save(user, 'services', body);
  }

  @Put('services/:id')
  @ApiZod(serviceInputSchema)
  updateService(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(serviceInputSchema) body: ServiceInput) {
    return this.save(user, 'services', body, id);
  }

  @Post('extras')
  @ApiZod(extraInputSchema)
  createExtra(@CurrentUser() user: AuthUser, @ZBody(extraInputSchema) body: ExtraInput) {
    return this.save(user, 'service_extras', body);
  }

  @Put('extras/:id')
  @ApiZod(extraInputSchema)
  updateExtra(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(extraInputSchema) body: ExtraInput) {
    return this.save(user, 'service_extras', body, id);
  }

  @Post('areas')
  @ApiZod(areaInputSchema)
  createArea(@CurrentUser() user: AuthUser, @ZBody(areaInputSchema) body: AreaInput) {
    return this.save(user, 'areas', body);
  }

  @Put('areas/:id')
  @ApiZod(areaInputSchema)
  updateArea(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(areaInputSchema) body: AreaInput) {
    return this.save(user, 'areas', body, id);
  }

  @Get('settings')
  async settings() {
    const rows = await this.db.query<{ key: string; value: unknown }>('select key, value from public.system_settings');
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  @Put('settings')
  @HttpCode(204)
  @ApiZod(settingsSchema)
  async updateSettings(@CurrentUser() user: AuthUser, @ZBody(settingsSchema) body: SettingsInput) {
    await this.db.tx(async (tx) => {
      for (const [key, value] of Object.entries(body)) {
        await tx.query(
          `insert into public.system_settings (key, value, is_public, updated_by) values ($1, $2, $3, $4)
           on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
          [key, JSON.stringify(value), key !== 'commission', user.id],
        );
      }
      await audit(tx, user.id, 'settings.update', 'system_settings', null, body);
    });
  }
}
