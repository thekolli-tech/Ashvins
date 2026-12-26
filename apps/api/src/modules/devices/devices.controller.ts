import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { registerDeviceSchema } from '@g-health/validation';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { DevicesService } from './devices.service';

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices')
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register or refresh the current user device and optional FCM token' })
  registerDevice(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(registerDeviceSchema))
    body: {
      deviceId: string;
      platform: 'android' | 'ios' | 'web';
      deviceName?: string;
      appVersion?: string;
      pushToken?: string;
    },
  ) {
    return this.devicesService.registerDevice(user, body);
  }

  @Get()
  @ApiOperation({ summary: 'List devices owned by the currently authenticated user' })
  listDevices(@CurrentUser() user: AuthenticatedUser) {
    return this.devicesService.listDevices(user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Revoke a registered device belonging to the current user' })
  revokeDevice(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.devicesService.revokeDevice(user, id);
  }
}
