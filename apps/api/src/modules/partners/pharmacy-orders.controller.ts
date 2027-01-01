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
import { CurrentUser } from '../auth/decorators';
import { PHARMACY_ORDER_STATUSES, type PharmacyOrderStatus } from './pharmacy-order-state';
import { PharmacyOrdersService } from './pharmacy-orders.service';

const createOrderSchema = z
  .object({
    patientId: z.string().uuid(),
    idempotencyKey: z.string().trim().min(4).max(128),
    medicineSummary: z.string().trim().min(2).max(255),
    quantity: z.number().int().min(1).max(1000).default(1),
    refillRequestId: z.string().uuid().optional(),
    prescriptionId: z.string().uuid().optional(),
  })
  .strict();

const transitionOrderSchema = z
  .object({
    status: z.enum(PHARMACY_ORDER_STATUSES),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

const listOrdersQuerySchema = z.object({
  status: z.enum(PHARMACY_ORDER_STATUSES).optional(),
});

@ApiTags('pharmacy-orders')
@ApiBearerAuth()
@Controller('partners/:partnerId/orders')
export class PharmacyOrdersController {
  constructor(private readonly ordersService: PharmacyOrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List incoming pharmacy orders (membership & RLS enforced)' })
  listOrders(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Query() rawQuery: Record<string, unknown>,
  ) {
    const parsed = listOrdersQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Invalid query parameters',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.ordersService.listOrders(
      user,
      partnerId,
      parsed.data.status as PharmacyOrderStatus | undefined,
    );
  }

  @Get(':orderId')
  @ApiOperation({ summary: 'Get a single pharmacy order (membership & RLS enforced)' })
  getOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.ordersService.getOrder(user, partnerId, orderId);
  }

  @Post()
  @ApiOperation({ summary: 'Create an idempotent pharmacy order (starts in PENDING)' })
  createOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = createOrderSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.ordersService.createOrder(user, partnerId, parsed.data);
  }

  @Patch(':orderId/status')
  @ApiOperation({ summary: 'Transition pharmacy order status with locking & stock reservation' })
  transitionOrderStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = transitionOrderSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.ordersService.transitionOrderStatus(
      user,
      partnerId,
      orderId,
      parsed.data.status,
      parsed.data.reason,
    );
  }

  @Get(':orderId/history')
  @ApiOperation({ summary: 'Get immutable audit status history for a pharmacy order' })
  getOrderHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.ordersService.getOrderHistory(user, partnerId, orderId);
  }
}
