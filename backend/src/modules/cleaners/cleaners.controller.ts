import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  type CleanerApplicationInput, cleanerApplicationSchema, type CleanerSettingsInput, cleanerSettingsSchema,
  type ReviewApplicationInput, reviewApplicationSchema, type ScheduleInput, scheduleSchema,
} from '@saranjom/shared';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { ApiZod, pageSchema, ZBody, ZQuery } from '../../common/zod.js';
import { CleanersService } from './cleaners.service.js';

const statusSchema = z.object({ status: z.enum(['pending', 'approved', 'rejected']).default('pending') });

@ApiTags('cleaners')
@ApiBearerAuth()
@Controller()
export class CleanersController {
  constructor(private readonly cleaners: CleanersService) {}

  @Get('cleaner-application')
  myApplication(@CurrentUser() user: AuthUser) {
    return this.cleaners.myApplication(user);
  }

  @Post('cleaner-application')
  @ApiZod(cleanerApplicationSchema)
  apply(@CurrentUser() user: AuthUser, @ZBody(cleanerApplicationSchema) body: CleanerApplicationInput) {
    return this.cleaners.apply(user, body);
  }

  @Roles('cleaner')
  @Get('cleaner/profile')
  profile(@CurrentUser() user: AuthUser) {
    return this.cleaners.profile(user);
  }

  @Roles('cleaner')
  @Put('cleaner/profile')
  @ApiZod(cleanerSettingsSchema)
  updateProfile(@CurrentUser() user: AuthUser, @ZBody(cleanerSettingsSchema) body: CleanerSettingsInput) {
    return this.cleaners.updateProfile(user, body);
  }

  @Roles('cleaner')
  @Put('cleaner/schedule')
  @ApiZod(scheduleSchema)
  updateSchedule(@CurrentUser() user: AuthUser, @ZBody(scheduleSchema) body: ScheduleInput) {
    return this.cleaners.updateSchedule(user, body);
  }

  @Roles('cleaner')
  @Get('cleaner/earnings')
  earnings(@CurrentUser() user: AuthUser) {
    return this.cleaners.earnings(user);
  }

  @Roles('admin')
  @Get('admin/cleaners')
  cleanersList(@ZQuery(pageSchema) query: z.infer<typeof pageSchema>) {
    return this.cleaners.list(query.q, query.page);
  }

  @Roles('admin')
  @Get('admin/applications')
  applications(@ZQuery(statusSchema) query: z.infer<typeof statusSchema>) {
    return this.cleaners.listApplications(query.status);
  }

  @Roles('admin')
  @Post('admin/applications/:id/review')
  @HttpCode(200)
  @ApiZod(reviewApplicationSchema)
  review(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(reviewApplicationSchema) body: ReviewApplicationInput) {
    return this.cleaners.review(user, id, body);
  }
}
