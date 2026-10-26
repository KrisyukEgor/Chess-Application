import { User } from '@/auth/domain/entities/user.entity';
import { UserId } from '@/auth/domain/value-objects/user-id.vo';

export interface IUserRepository {
  findById(id: UserId): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  save(user: User): Promise<void>;
}
