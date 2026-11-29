import type { AdminSettingsDto } from '@chess/shared';
import { Injectable } from '@nestjs/common';

import type { ISettingsProvider } from '@/shared/application';
import { PrismaService } from '@/shared/infrastructure/prisma.service';

const TTL_MS = 30_000;

const DEFAULTS: AdminSettingsDto = {
  maxObservers: 20,
  roomTtlMinutes: 30,
  notificationRetentionDays: 30,
  mailDailyLimit: 300,
};

@Injectable()
export class SettingsProvider implements ISettingsProvider {
  private values: AdminSettingsDto = { ...DEFAULTS };
  private expiresAt = 0;

  constructor(private readonly prisma: PrismaService) {}

  public async get(key: keyof AdminSettingsDto): Promise<number> {
    if (Date.now() >= this.expiresAt) await this.reload();
    return this.values[key];
  }

  private async reload(): Promise<void> {
    try {
      const rows = await this.prisma.systemSetting.findMany();
      this.values = {
        ...DEFAULTS,
        ...Object.fromEntries(rows.map((row) => [row.key, row.value])),
      } as AdminSettingsDto;
    } catch {
      // БД недоступна — используем последнее известное значение или дефолт.
    }
    this.expiresAt = Date.now() + TTL_MS;
  }
}
