import { Inject, Injectable } from '@nestjs/common';

import { REDIS_SERVICE } from '@/shared/application';
import type { RedisService } from '@/shared/infrastructure/redis.service';

const PRESENCE_TTL_SECONDS = 120;

interface PresenceRecord {
  sockets: string[];
  lastSeen: number;
}

@Injectable()
export class PresenceService {
  constructor(@Inject(REDIS_SERVICE) private readonly redis: RedisService) {}

  public async connected(gameId: string, userId: string, socketId: string): Promise<void> {
    const key = this.key(gameId, userId);
    const record = await this.read(key);
    if (!record.sockets.includes(socketId)) {
      record.sockets.push(socketId);
    }
    record.lastSeen = Date.now();
    await this.write(key, record);
  }

  public async disconnected(gameId: string, userId: string, socketId: string): Promise<void> {
    const key = this.key(gameId, userId);
    const record = await this.read(key);
    record.sockets = record.sockets.filter((id) => id !== socketId);
    record.lastSeen = Date.now();
    await this.write(key, record);
  }

  public async touch(gameId: string, userId: string): Promise<void> {
    const key = this.key(gameId, userId);
    const record = await this.read(key);
    record.lastSeen = Date.now();
    await this.write(key, record);
  }

  public async hasConnection(gameId: string, userId: string): Promise<boolean> {
    if (!this.redis.isAvailable()) {
      return true;
    }
    const record = await this.read(this.key(gameId, userId));
    return record.sockets.length > 0;
  }

  public async lastSeen(gameId: string, userId: string): Promise<number> {
    if (!this.redis.isAvailable()) {
      return Date.now();
    }
    const record = await this.read(this.key(gameId, userId));
    return record.lastSeen;
  }

  private key(gameId: string, userId: string): string {
    return `presence:${gameId}:${userId}`;
  }

  private async read(key: string): Promise<PresenceRecord> {
    const raw = await this.redis.get(key);
    if (!raw) {
      return { sockets: [], lastSeen: Date.now() };
    }
    try {
      const parsed = JSON.parse(raw) as PresenceRecord;
      return {
        sockets: Array.isArray(parsed.sockets) ? parsed.sockets : [],
        lastSeen: typeof parsed.lastSeen === 'number' ? parsed.lastSeen : Date.now(),
      };
    } catch {
      return { sockets: [], lastSeen: Date.now() };
    }
  }

  private async write(key: string, record: PresenceRecord): Promise<void> {
    await this.redis.set(key, JSON.stringify(record), PRESENCE_TTL_SECONDS);
  }
}
