import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { PROVIDER_LIFECYCLE_STATUSES } from './provider-lifecycle';
import { ProvidersService, type ProviderType } from './providers.service';

const registerProviderSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    displayName: z.string().trim().min(2).max(200).optional(),
    partnerType: z.enum(['pharmacy', 'doctor', 'clinic', 'hospital', 'lab']),
    registrationNumber: z.string().trim().min(3).max(100),
    contactPhone: z.string().trim().min(6).max(32).optional(),
    contactEmail: z.string().trim().email().max(255).optional(),
    addressLine: z.string().trim().min(3).max(500).optional(),
    city: z.string().trim().min(2).max(120).optional(),
    state: z.string().trim().min(2).max(120).optional(),
    postalCode: z.string().trim().min(3).max(20).optional(),
  })
  .strict();

const updateProviderProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(200).optional(),
    contactPhone: z.string().trim().min(6).max(32).optional(),
    contactEmail: z.string().trim().email().max(255).optional(),
    addressLine: z.string().trim().min(3).max(500).optional(),
    city: z.string().trim().min(2).max(120).optional(),
    state: z.string().trim().min(2).max(120).optional(),
    postalCode: z.string().trim().min(3).max(20).optional(),
  })
  .strict();

const requestDocUploadSchema = z
  .object({
    documentCategory: z.string().trim().min(2).max(48),
    filename: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().min(3).max(100),
    fileSize: z.number().int().min(1).max(20 * 1024 * 1024),
    checksumSha256: z.string().trim().regex(/^[a-fA-F0-9]{64}$/),
  })
  .strict();

const reviewProviderSchema = z
  .object({
    targetStatus: z.enum(PROVIDER_LIFECYCLE_STATUSES),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

@ApiTags('providers')
@ApiBearerAuth()
@Controller('providers')
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  @Get('mine')
  @ApiOperation({ summary: 'List provider organizations owned/joined by the current user' })
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.providersService.listMyProviders(user);
  }

  @Get('admin/all')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'List all provider applications for Admin lifecycle review' })
  listAllForAdmin(@CurrentUser() user: AuthenticatedUser) {
    return this.providersService.listAllProvidersForAdmin(user);
  }

  @Post()
  @ApiOperation({ summary: 'Register a new provider (starts in DRAFT / pending)' })
  registerProvider(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = registerProviderSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.providersService.registerProvider(user, {
      ...parsed.data,
      partnerType: parsed.data.partnerType as ProviderType,
    });
  }

  @Patch(':partnerId/profile')
  @ApiOperation({ summary: 'Update provider display name, contact, and address details' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = updateProviderProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.providersService.updateProviderProfile(user, partnerId, parsed.data);
  }

  @Post(':partnerId/submit')
  @ApiOperation({ summary: 'Submit or resubmit provider application for Admin review' })
  submitApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
  ) {
    return this.providersService.submitApplication(user, partnerId);
  }

  @Post(':partnerId/documents/upload-url')
  @ApiOperation({ summary: 'Initiate private Cloudflare R2 upload for verification document' })
  requestDocUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = requestDocUploadSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.providersService.requestVerificationDocumentUpload(user, partnerId, parsed.data);
  }

  @Post(':partnerId/documents/:docId/complete')
  @ApiOperation({ summary: 'Verify private R2 object exists and mark document UPLOADED' })
  completeDocUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    return this.providersService.completeVerificationDocumentUpload(user, partnerId, docId);
  }

  @Get(':partnerId/documents')
  @ApiOperation({ summary: 'List verification documents for a provider (member or ADMIN)' })
  listDocs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
  ) {
    return this.providersService.listVerificationDocuments(user, partnerId);
  }

  @Get(':partnerId/documents/:docId/download-url')
  @ApiOperation({ summary: 'Issue short-lived private R2 download URL (member or ADMIN, audited)' })
  getDocDownloadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    return this.providersService.getVerificationDocumentDownloadUrl(user, partnerId, docId);
  }

  @Patch(':partnerId/review')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin lifecycle review (UNDER_REVIEW, VERIFIED, REJECTED, SUSPENDED)' })
  reviewProvider(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = reviewProviderSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.providersService.reviewProvider(adminUser, partnerId, parsed.data);
  }
}
