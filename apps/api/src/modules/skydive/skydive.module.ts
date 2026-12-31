import { Module } from '@nestjs/common';
import {
  DistributedRateLimiter,
  RedisRestAtomicCounterStore,
} from './distributed-rate-limiter';
import { OpenAiSkydiveProvider } from './openai-skydive.provider';
import {
  SKYDIVE_DISTRIBUTED_LIMITER,
  SkydiveController,
} from './skydive.controller';
import { SkydiveService } from './skydive.service';

@Module({
  controllers: [SkydiveController],
  providers: [
    SkydiveService,
    OpenAiSkydiveProvider,
    {
      provide: SKYDIVE_DISTRIBUTED_LIMITER,
      useFactory: (): DistributedRateLimiter | null => {
        const restUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
        const restToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
        if (!restUrl || !restToken) return null;
        return new DistributedRateLimiter(new RedisRestAtomicCounterStore(restUrl, restToken));
      },
    },
  ],
  exports: [SkydiveService],
})
export class SkydiveModule {}
