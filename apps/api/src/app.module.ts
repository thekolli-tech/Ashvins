import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env.config';
import { HealthController } from './common/health.controller';
import { LegalController } from './common/legal.controller';
import { DatabaseModule } from './modules/database/database.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { PatientsModule } from './modules/patients/patients.module';
import { GuardiansModule } from './modules/guardians/guardians.module';
import { DevicesModule } from './modules/devices/devices.module';
import { MedicinesModule } from './modules/medicines/medicines.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { HealthDocumentsModule } from './modules/health-documents/health-documents.module';
import { ConsentModule } from './modules/consent/consent.module';
import { CareAlertsModule } from './modules/care-alerts/care-alerts.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { SkydiveModule } from './modules/skydive/skydive.module';
import { AdminModule } from './modules/admin/admin.module';
import { PartnersModule } from './modules/partners/partners.module';
import { PaymentsModule } from './modules/payments/payments.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    DatabaseModule,
    AuditModule,
    AuthModule,
    UsersModule,
    PatientsModule,
    GuardiansModule,
    DevicesModule,
    MedicinesModule,
    AppointmentsModule,
    HealthDocumentsModule,
    ConsentModule,
    CareAlertsModule,
    NotificationsModule,
    SkydiveModule,
    AdminModule,
    PartnersModule,
    PaymentsModule,
  ],
  controllers: [HealthController, LegalController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
