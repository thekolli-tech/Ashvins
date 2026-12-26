import { Module } from '@nestjs/common';
import { HealthDocumentsController } from './health-documents.controller';
import { HealthDocumentsService } from './health-documents.service';
import { R2StorageService } from './r2-storage.service';

@Module({
  controllers: [HealthDocumentsController],
  providers: [HealthDocumentsService, R2StorageService],
  exports: [HealthDocumentsService, R2StorageService],
})
export class HealthDocumentsModule {}
