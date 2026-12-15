import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { DashboardService } from './dashboard.service.js';

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller()
export class DashboardController {
  constructor(private readonly dashboards: DashboardService) {}

  @Get('dashboard/customer')
  customer(@CurrentUser() user: AuthUser) {
    return this.dashboards.customer(user);
  }

  @Roles('cleaner')
  @Get('dashboard/cleaner')
  cleaner(@CurrentUser() user: AuthUser) {
    return this.dashboards.cleaner(user);
  }

  @Roles('admin')
  @Get('admin/analytics')
  admin() {
    return this.dashboards.admin();
  }
}
