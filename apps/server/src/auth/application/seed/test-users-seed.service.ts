import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';

import { BCRYPT_COST, BCRYPT_PREHASH, USER_REPOSITORY } from '@/auth/application/auth.constants';
import { IUserRepository, User, UserId, UserRole } from '@/auth/domain';

const TEST_PASSWORD = 'Passw0rd123';

const TEST_ACCOUNTS: ReadonlyArray<{
  email: string;
  username: string;
  role: UserRole;
}> = [
  { email: 'player1@example.com', username: 'player1', role: 'player' },
  { email: 'player2@example.com', username: 'player2', role: 'player' },
  { email: 'admin@example.com', username: 'admin_test', role: 'admin' },
];

@Injectable()
export class TestUsersSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TestUsersSeedService.name);

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {}

  public async onApplicationBootstrap(): Promise<void> {
    try {
      for (const account of TEST_ACCOUNTS) {
        await this.ensureAccount(account);
      }
      this.logger.log(
        `Тестовые учётные записи готовы: ${TEST_ACCOUNTS.map(({ email, role }) => `${email} (${role})`).join(', ')}`,
      );
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : String(error));
    }
  }

  private async ensureAccount(account: (typeof TEST_ACCOUNTS)[number]): Promise<void> {
    const existing = await this.userRepository.findByEmail(account.email);
    const passwordHash = await this.hashPassword(TEST_PASSWORD);
    const now = new Date();

    if (existing) {
      await this.userRepository.save(
        User.restore(UserId.create(existing.id), {
          email: existing.email,
          username: existing.username,
          usernameNormalized: existing.usernameNormalized,
          passwordHash,
          role: account.role,
          countryCode: existing.countryCode,
          consentAt: existing.consentAt,
          emailVerifiedAt: now,
          created_at: existing.created_at,
          updated_at: now,
        }),
      );
      return;
    }

    const user = User.create(account.email, account.username, passwordHash, now, account.role);
    user.verifyEmail(now);
    await this.userRepository.save(user);
  }

  private async hashPassword(password: string): Promise<string> {
    const input = BCRYPT_PREHASH
      ? createHash('sha256').update(password).digest('base64')
      : password;
    return bcrypt.hash(input, BCRYPT_COST);
  }
}
