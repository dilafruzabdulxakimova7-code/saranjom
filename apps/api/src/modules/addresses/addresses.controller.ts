import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type AddressInput, addressSchema } from '@saranjom/shared';
import { type AuthUser, CurrentUser } from '../../common/auth.js';
import { camel, camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { conflict, notFound } from '../../common/errors.js';
import { ApiZod, ZBody } from '../../common/zod.js';

const COLUMNS = 'id, label, area_id, street, apartment, notes';
const MAX_ADDRESSES = 10;

@ApiTags('addresses')
@ApiBearerAuth()
@Controller('addresses')
export class AddressesController {
  constructor(private readonly db: Db) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    return camelAll(await this.db.query(`select ${COLUMNS} from public.addresses where user_id = $1 and deleted_at is null order by created_at desc`, [user.id]));
  }

  @Post()
  @ApiZod(addressSchema)
  async create(@CurrentUser() user: AuthUser, @ZBody(addressSchema) body: AddressInput) {
    const count = await this.db.one<{ count: number }>('select count(*) from public.addresses where user_id = $1 and deleted_at is null', [user.id]);
    if (count!.count >= MAX_ADDRESSES) throw conflict('address_limit');
    const row = await this.db.one<Record<string, unknown>>(
      `insert into public.addresses (user_id, label, area_id, street, apartment, notes) values ($1, $2, $3, $4, $5, $6) returning ${COLUMNS}`,
      [user.id, body.label, body.areaId, body.street, body.apartment, body.notes],
    );
    return camel(row!);
  }

  @Put(':id')
  @ApiZod(addressSchema)
  async update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(addressSchema) body: AddressInput) {
    const row = await this.db.one<Record<string, unknown>>(
      `update public.addresses set label = $3, area_id = $4, street = $5, apartment = $6, notes = $7
       where id = $1 and user_id = $2 and deleted_at is null returning ${COLUMNS}`,
      [id, user.id, body.label, body.areaId, body.street, body.apartment, body.notes],
    );
    if (!row) throw notFound();
    return camel(row);
  }

  // Soft delete: past bookings keep their own address snapshot.
  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const row = await this.db.one('update public.addresses set deleted_at = now() where id = $1 and user_id = $2 and deleted_at is null returning id', [id, user.id]);
    if (!row) throw notFound();
  }
}
