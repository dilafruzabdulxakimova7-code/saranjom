import { Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type UpdateProfileInput, updateProfileSchema } from '@saranjom/shared';
import { type AuthUser, CurrentUser } from '../../common/auth.js';
import { camel } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { ApiZod, ZBody } from '../../common/zod.js';

@ApiTags('profile')
@ApiBearerAuth()
@Controller('me')
export class ProfilesController {
  constructor(private readonly db: Db) {}

  @Get()
  async me(@CurrentUser() user: AuthUser) {
    const row = await this.db.one<Record<string, unknown>>('select id, full_name, phone, role, locale, is_blocked from public.profiles where id = $1', [user.id]);
    return { ...camel(row!), email: user.email };
  }

  // Only these three columns can ever be written here; role and block state cannot.
  @Patch()
  @ApiZod(updateProfileSchema)
  async update(@CurrentUser() user: AuthUser, @ZBody(updateProfileSchema) body: UpdateProfileInput) {
    await this.db.query(
      `update public.profiles set full_name = $2, phone = case when $3 then $4 else phone end, locale = coalesce($5, locale) where id = $1`,
      [user.id, body.fullName, body.phone !== undefined, body.phone ?? null, body.locale ?? null],
    );
    return this.me(user);
  }
}
