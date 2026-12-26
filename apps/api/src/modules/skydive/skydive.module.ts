import { Module } from '@nestjs/common';
import { SkydiveController } from './skydive.controller';
import { SkydiveService } from './skydive.service';

@Module({
  controllers: [SkydiveController],
  providers: [SkydiveService],
  exports: [SkydiveService],
})
export class SkydiveModule {}
