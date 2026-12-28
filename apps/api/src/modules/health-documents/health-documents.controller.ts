import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createHealthDocumentSchema } from '@g-health/validation';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { HealthDocumentsService } from './health-documents.service';

@ApiTags('health-documents')
@ApiBearerAuth()
@Controller('health-documents')
export class HealthDocumentsController {
  constructor(private readonly docsService: HealthDocumentsService) {}

  @Get()
  @ApiOperation({ summary: 'List accessible Health Vault documents (RLS & consent enforced)' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.docsService.list(user);
  }

  @Post()
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Create Health Vault document metadata for private R2 upload' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = createHealthDocumentSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.docsService.createMetadata(user, parsed.data);
  }

  @Post(':id/upload-url')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Issue a short-lived presigned PUT upload URL for private R2 storage' })
  getUploadUrl(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.docsService.getUploadUrl(user, id);
  }

  @Post(':id/complete')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Verify private R2 object upload and mark document uploaded (audited)' })
  completeUpload(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.docsService.completeUpload(user, id);
  }

  @Get(':id/download-url')
  @ApiOperation({ summary: 'Issue a short-lived authorized download URL (audited before return)' })
  getDownloadUrl(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.docsService.getDownloadUrl(user, id);
  }

  @Delete(':id')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Soft-delete a health document (retains record for legal retention)' })
  softDelete(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.docsService.softDelete(user, id);
  }
}
