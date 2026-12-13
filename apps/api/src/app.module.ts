import { type DynamicModule, Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthGuard, TokenVerifier } from './common/auth.js';
import { DbModule } from './common/db.js';
import { ErrorFilter } from './common/errors.js';
import { ENV, type Env } from './config/env.js';
import { AddressesModule } from './modules/addresses/addresses.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { CleanersModule } from './modules/cleaners/cleaners.module.js';
import { ComplaintsModule } from './modules/complaints/complaints.module.js';
import { ContactModule } from './modules/contact/contact.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { DocumentsModule } from './modules/documents/documents.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { MessagingModule } from './modules/messaging/messaging.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { ProfilesModule } from './modules/profiles/profiles.module.js';
import { PublicModule } from './modules/public/public.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { UploadsModule } from './modules/uploads/uploads.module.js';

@Global()
@Module({})
class EnvModule {
  static with(env: Env): DynamicModule {
    return { module: EnvModule, providers: [{ provide: ENV, useValue: env }], exports: [ENV] };
  }
}

@Module({})
export class AppModule {
  static with(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        EnvModule.with(env),
        ThrottlerModule.forRoot([{ limit: env.NODE_ENV === 'test' ? 10_000 : 120, ttl: 60_000 }]),
        DbModule,
        NotificationsModule,
        HealthModule,
        ProfilesModule,
        AddressesModule,
        CatalogModule,
        BookingsModule,
        CleanersModule,
        UploadsModule,
        MessagingModule,
        ReviewsModule,
        ComplaintsModule,
        PaymentsModule,
        AdminModule,
        ContactModule,
        DashboardModule,
        DocumentsModule,
        PublicModule,
      ],
      providers: [
        TokenVerifier,
        // Order matters: rate limit before doing any token or database work.
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_FILTER, useClass: ErrorFilter },
      ],
    };
  }
}
