import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';

import { IUserRepository, User, UserId } from '@/auth/domain';

import { TestUsersSeedService } from './test-users-seed.service';

const PASSWORD = 'Passw0rd123';

class InMemoryUserRepository implements IUserRepository {
  public readonly users = new Map<string, User>();

  public async findById(id: UserId): Promise<User | null> {
    return this.users.get(id.value) ?? null;
  }

  public async findByEmail(email: string): Promise<User | null> {
    return (
      [...this.users.values()].find((user) => user.email === User.normalizeEmail(email)) ?? null
    );
  }

  public async findByUsernameNormalized(username: string): Promise<User | null> {
    return (
      [...this.users.values()].find(
        (user) => user.usernameNormalized === User.normalizeUsername(username),
      ) ?? null
    );
  }

  public async save(user: User): Promise<void> {
    this.users.set(user.id, user);
  }

  public async deleteAccount(id: UserId): Promise<void> {
    this.users.delete(id.value);
  }

  public async deleteExpiredUnverified(): Promise<number> {
    return 0;
  }
}

function prehash(password: string): string {
  return createHash('sha256').update(password).digest('base64');
}

describe('TestUsersSeedService', () => {
  let users: InMemoryUserRepository;
  let service: TestUsersSeedService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    service = new TestUsersSeedService(users);
  });

  it('создаёт двух тестовых игроков и администратора', async () => {
    await service.onApplicationBootstrap();

    const all = [...users.users.values()];
    expect(all).toHaveLength(3);
    expect(all.filter((user) => user.role === 'player')).toHaveLength(2);
    expect(all.filter((user) => user.role === 'admin')).toHaveLength(1);
    expect(all.map((user) => user.email).sort()).toEqual([
      'admin@example.com',
      'player1@example.com',
      'player2@example.com',
    ]);

    for (const user of all) {
      expect(user.isEmailVerified).toBe(true);
      expect(bcrypt.compareSync(prehash(PASSWORD), user.password)).toBe(true);
    }
  });

  it('идемпотентно восстанавливает тестовую учётку администратора', async () => {
    await service.onApplicationBootstrap();
    const admin = [...users.users.values()].find((user) => user.email === 'admin@example.com')!;
    const now = new Date();

    await users.save(
      User.restore(UserId.create(admin.id), {
        email: admin.email,
        username: admin.username,
        usernameNormalized: admin.usernameNormalized,
        passwordHash: bcrypt.hashSync('other-password', 4),
        role: 'player',
        consentAt: admin.consentAt,
        created_at: admin.created_at,
        updated_at: now,
        blockedReason: 'blocked',
      }),
    );

    await service.onApplicationBootstrap();

    const all = [...users.users.values()];
    expect(all).toHaveLength(3);
    const restored = all.find((user) => user.email === 'admin@example.com')!;
    expect(restored.role).toBe('admin');
    expect(restored.isEmailVerified).toBe(true);
    expect(restored.blockedReason).toBeUndefined();
    expect(bcrypt.compareSync(prehash(PASSWORD), restored.password)).toBe(true);
  });
});
