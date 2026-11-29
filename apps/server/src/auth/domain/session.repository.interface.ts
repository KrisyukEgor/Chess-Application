import { Session } from '@/auth/domain/entities/session.entity';

export interface ISessionRepository {
  findById(id: string): Promise<Session | null>;
  findActiveByUserId(userId: string): Promise<Session[]>;
  save(session: Session): Promise<void>;
  consume(id: string, at: Date): Promise<boolean>;
  revokeFamily(familyId: string, at: Date): Promise<void>;
  revokeAllForUser(userId: string, at: Date): Promise<void>;
}
