import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor(config: ConfigService) {
    this.client = new Redis(config.get<string>('app.redisUrl') ?? 'redis://localhost:6379', {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    this.client.on('error', (error: Error) => {
      this.logger.warn(`Redis unavailable: ${error.message}`);
    });
  }

  public async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();
    } catch {
      this.logger.warn('Redis connection failed; cache and presence are disabled');
    }
  }

  public async onModuleDestroy(): Promise<void> {
    if (this.client.status === 'ready') {
      await this.client.quit();
    }
  }

  public isAvailable(): boolean {
    return this.isReady();
  }

  public async get(key: string): Promise<string | null> {
    if (!this.isReady()) {
      return null;
    }
    return this.client.get(key);
  }

  public async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (!this.isReady()) {
      return;
    }
    if (ttlSeconds) {
      await this.client.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, value);
    }
  }

  public async del(key: string): Promise<void> {
    if (this.isReady()) {
      await this.client.del(key);
    }
  }

  public async setNx(key: string, value: string, ttlMs: number): Promise<boolean> {
    if (!this.isReady()) {
      return true;
    }
    const acquired = await this.client.set(key, value, 'PX', ttlMs, 'NX');
    return acquired === 'OK';
  }

  private isReady(): boolean {
    return this.client.status === 'ready';
  }
}
