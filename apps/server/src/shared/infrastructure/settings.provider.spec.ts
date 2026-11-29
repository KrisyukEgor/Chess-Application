import { SettingsProvider } from './settings.provider';

describe('SettingsProvider', () => {
  it('Дополняет частичные строки БД дефолтами', async () => {
    const prisma = {
      systemSetting: {
        findMany: async () => [{ key: 'maxObservers', value: 5 }],
      },
    };
    const provider = new SettingsProvider(prisma as never);

    expect(await provider.get('maxObservers')).toBe(5);
    expect(await provider.get('mailDailyLimit')).toBe(300);
    expect(await provider.get('notificationRetentionDays')).toBe(30);
  });

  it('Использует предыдущие значения при недоступной БД', async () => {
    const prisma = {
      systemSetting: {
        findMany: async () => {
          throw new Error('db down');
        },
      },
    };
    const provider = new SettingsProvider(prisma as never);

    expect(await provider.get('roomTtlMinutes')).toBe(30);
  });
});
