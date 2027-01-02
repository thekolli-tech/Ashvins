import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { PROVIDER_LIFECYCLE_STATUSES, type ProviderLifecycleStatus } from './provider-lifecycle';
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
    ownerName: z.string().trim().min(2).max(200).optional(),
    ownerPhone: z.string().trim().min(6).max(32).optional(),
    ownerEmail: z.string().trim().email().max(255).optional(),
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
    ownerName: z.string().trim().min(2).max(200).optional(),
    ownerPhone: z.string().trim().min(6).max(32).optional(),
    ownerEmail: z.string().trim().email().max(255).optional(),
  })
  .strict();

const requestDocUploadSchema = z
  .object({
    documentCategory: z.string().trim().min(2).max(48),
    filename: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().min(3).max(100),
    fileSize: z.number().int().min(1).max(20 * 1024 * 1024),
    checksumSha256: z.string().trim().regex(/^[a-fA-F0-9]{64}$/),
    licenseNumber: z.string().trim().min(2).max(120).optional(),
    issuingAuthority: z.string().trim().min(2).max(200).optional(),
    issueDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    expiryDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    isMandatory: z.boolean().optional(),
  })
  .strict();

const reviewDocSchema = z
  .object({
    decision: z.enum(['VERIFIED', 'REJECTED']),
    reviewNote: z.string().trim().max(500).optional(),
  })
  .strict();

const reviewProviderSchema = z
  .object({
    targetStatus: z.enum(PROVIDER_LIFECYCLE_STATUSES),
    reason: z.string().trim().max(500).optional(),
    additionalInfoNote: z.string().trim().max(500).optional(),
  })
  .strict();

@ApiTags('providers')
@Controller('providers')
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  @Public()
  @Get('public')
  @ApiOperation({ summary: 'Public search returning ONLY APPROVED/VERIFIED providers' })
  listPublic(
    @Query('partnerType') partnerType?: string,
    @Query('city') city?: string,
  ) {
    const validType =
      partnerType && ['pharmacy', 'doctor', 'clinic', 'hospital', 'lab'].includes(partnerType)
        ? (partnerType as ProviderType)
        : undefined;
    return this.providersService.listPublicApprovedProviders({
      partnerType: validType,
      city,
    });
  }

  @ApiBearerAuth()
  @Get('mine')
  @ApiOperation({ summary: 'List provider organizations owned/joined by the current user' })
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.providersService.listMyProviders(user);
  }

  @ApiBearerAuth()
  @Get('admin/all')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'List provider applications for Platform SUPER_ADMIN review' })
  listAllForSuperAdmin(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
  ) {
    const validStatus =
      status && (PROVIDER_LIFECYCLE_STATUSES as readonly string[]).includes(status)
        ? (status as ProviderLifecycleStatus)
        : undefined;
    return this.providersService.listAllProvidersForSuperAdmin(user, validStatus);
  }

  @ApiBearerAuth()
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

  @ApiBearerAuth()
  @Patch(':partnerId/profile')
  @ApiOperation({ summary: 'Update provider details, address, and owner/representative info' })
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

  @ApiBearerAuth()
  @Post(':partnerId/submit')
  @ApiOperation({ summary: 'Submit or resubmit provider application for SUPER_ADMIN review' })
  submitApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
  ) {
    return this.providersService.submitApplication(user, partnerId);
  }

  @ApiBearerAuth()
  @Post(':partnerId/documents/upload-url')
  @ApiOperation({ summary: 'Initiate private Cloudflare R2 upload for a license document' })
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

  @ApiBearerAuth()
  @Post(':partnerId/documents/:docId/renew')
  @ApiOperation({ summary: 'Upload a renewal license replacing an existing one (requires re-verification)' })
  renewLicenseDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = requestDocUploadSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.providersService.requestVerificationDocumentUpload(user, partnerId, {
      ...parsed.data,
      replacesDocumentId: docId,
    });
  }

  @ApiBearerAuth()
  @Post(':partnerId/documents/:docId/complete')
  @ApiOperation({ summary: 'Verify private R2 object exists and mark document UPLOADED' })
  completeDocUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    return this.providersService.completeVerificationDocumentUpload(user, partnerId, docId);
  }

  @ApiBearerAuth()
  @Get(':partnerId/documents')
  @ApiOperation({ summary: 'List license documents for a provider (owner/member or SUPER_ADMIN)' })
  listDocs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
  ) {
    return this.providersService.listVerificationDocuments(user, partnerId);
  }

  @ApiBearerAuth()
  @Get(':partnerId/documents/:docId/download-url')
  @ApiOperation({ summary: 'Issue short-lived private R2 download URL (owner or SUPER_ADMIN, audited)' })
  getDocDownloadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    return this.providersService.getVerificationDocumentDownloadUrl(user, partnerId, docId);
  }

  @ApiBearerAuth()
  @Patch(':partnerId/documents/:docId/review')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Verify or reject an individual license document (SUPER_ADMIN only, audited)' })
  reviewDocument(
    @CurrentUser() superAdminUser: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = reviewDocSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.providersService.reviewDocument(superAdminUser, partnerId, docId, parsed.data);
  }

  @ApiBearerAuth()
  @Patch(':partnerId/review')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Platform SUPER_ADMIN decision (APPROVED, REJECTED, ADDITIONAL_INFORMATION_REQUIRED, SUSPENDED, EXPIRED)' })
  reviewProvider(
    @CurrentUser() superAdminUser: AuthenticatedUser,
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
    return this.providersService.reviewProvider(superAdminUser, partnerId, parsed.data);
  }
}
