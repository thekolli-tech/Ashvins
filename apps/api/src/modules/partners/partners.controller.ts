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
import {
  createStockRecordSchema,
  registerPharmacySchema,
  updateRefillStatusSchema,
} from '@g-health/validation';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { PartnersService } from './partners.service';

@ApiTags('partners')
@ApiBearerAuth()
@Controller('partners')
export class PartnersController {
  constructor(private readonly partnersService: PartnersService) {}

  @Post('pharmacies')
  @ApiOperation({ summary: 'Submit a pharmacy registration (starts as verification pending)' })
  registerPharmacy(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = registerPharmacySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.partnersService.registerPharmacy(user, parsed.data);
  }

  @Get(':partnerId/stock')
  @ApiOperation({ summary: 'List store-specific stock records (RLS-isolated)' })
  listStock(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
  ) {
    return this.partnersService.listStock(user, partnerId);
  }

  @Post(':partnerId/stock')
  @ApiOperation({ summary: 'Add a timestamped stock record for this pharmacy' })
  addStock(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = createStockRecordSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.partnersService.addStock(user, partnerId, parsed.data);
  }

  @Get(':partnerId/refills')
  @ApiOperation({ summary: 'List incoming refill requests directed to this pharmacy' })
  listRefills(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
  ) {
    return this.partnersService.listPartnerRefills(user, partnerId);
  }

  @Patch(':partnerId/refills/:refillId/status')
  @ApiOperation({ summary: 'Update refill request status with server-side transition checks' })
  updateRefillStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('refillId', ParseUUIDPipe) refillId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = updateRefillStatusSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.partnersService.updateRefillStatus(user, partnerId, refillId, parsed.data.status);
  }
}
