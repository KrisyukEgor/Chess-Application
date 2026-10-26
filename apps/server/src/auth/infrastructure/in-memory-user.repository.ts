import { IUserRepository, User, UserId } from '@/auth/domain';

export class InMemoryUserRepository implements IUserRepository {
  private readonly users = new Map<string, User>();

  public async findById(id: UserId): Promise<User | null> {
    const user = this.users.get(id.value);
    return user ?? null;
  }

  public async findByEmail(email: string): Promise<User | null> {
    const normalized = email.toLowerCase().trim();
    for (const user of this.users.values()) {
      if (user.email === normalized) {
        return user;
      }
    }
    return null;
  }

  public async save(user: User): Promise<void> {
    this.users.set(user.id, user);
  }
}
