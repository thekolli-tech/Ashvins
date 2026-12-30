import { Module } from '@nestjs/common';
import { OpenAiSkydiveProvider } from './openai-skydive.provider';
import { SkydiveController } from './skydive.controller';
import { SkydiveService } from './skydive.service';

@Module({
  controllers: [SkydiveController],
  providers: [SkydiveService, OpenAiSkydiveProvider],
  exports: [SkydiveService],
})
export class SkydiveModule {}
