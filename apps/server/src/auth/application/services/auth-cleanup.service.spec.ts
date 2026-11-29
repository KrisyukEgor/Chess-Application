import { Logger } from '@nestjs/common';

import { AuthCleanupService } from '@/auth/application/services/auth-cleanup.service';
import { IUserRepository, User } from '@/auth/domain';

const DAY = 24 * 60 * 60 * 1000;
const UNVERIFIED_TTL = 7 * DAY;

class CleanupUserRepository implements IUserRepository {
  public removed = 0;
  public failed = false;
  public before?: Date;

  public async findById(): Promise<User | null> {
    throw new Error('not used');
  }

  public async findByEmail(): Promise<User | null> {
    throw new Error('not used');
  }

  public async findByUsernameNormalized(): Promise<User | null> {
    throw new Error('not used');
  }

  public async save(): Promise<void> {
    throw new Error('not used');
  }

  public async deleteAccount(): Promise<void> {
    throw new Error('not used');
  }

  public async deleteExpiredUnverified(before: Date): Promise<number> {
    this.before = before;
    if (this.failed) {
      throw new Error('БД недоступна');
    }
    return this.removed;
  }
}

describe('AuthCleanupService', () => {
  let repository: CleanupUserRepository;
  let service: AuthCleanupService;

  beforeEach(() => {
    repository = new CleanupUserRepository();
    service = new AuthCleanupService(repository);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('удаляет неподтверждённые учётные записи старше семи дней и пишет счёт в лог', async () => {
    repository.removed = 2;
    const startedAt = Date.now();

    await service.cleanupExpiredUsers();

    expect(repository.before).toBeInstanceOf(Date);
    expect(repository.before!.getTime()).toBeGreaterThanOrEqual(startedAt - UNVERIFIED_TTL);
    expect(repository.before!.getTime()).toBeLessThanOrEqual(Date.now() - UNVERIFIED_TTL);
    expect(Logger.prototype.log).toHaveBeenCalledWith('Удалено неподтверждённых учётных записей: 2');
  });

  it('не пишет в лог, если удалять нечего', async () => {
    await service.cleanupExpiredUsers();

    expect(Logger.prototype.log).not.toHaveBeenCalled();
  });

  it('логирует ошибку репозитория и не пробрасывает её', async () => {
    repository.failed = true;

    await expect(service.cleanupExpiredUsers()).resolves.toBeUndefined();

    expect(Logger.prototype.error).toHaveBeenCalled();
  });
});
