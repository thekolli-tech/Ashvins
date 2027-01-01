import { Module } from '@nestjs/common';
import { HealthDocumentsModule } from '../health-documents/health-documents.module';
import { PartnersController } from './partners.controller';
import { PartnersService } from './partners.service';
import { PharmacyOrdersController } from './pharmacy-orders.controller';
import { PharmacyOrdersService } from './pharmacy-orders.service';
import { ProvidersController } from './providers.controller';
import { ProvidersService } from './providers.service';

@Module({
  imports: [HealthDocumentsModule],
  controllers: [PartnersController, PharmacyOrdersController, ProvidersController],
  providers: [PartnersService, PharmacyOrdersService, ProvidersService],
  exports: [PartnersService, PharmacyOrdersService, ProvidersService],
})
export class PartnersModule {}
