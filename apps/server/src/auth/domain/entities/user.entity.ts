import { UserId } from '@/auth/domain/value-objects/user-id.vo';
import { AggregateRoot } from '@/shared/domain';

export type UserRole = 'player' | 'admin';

export interface UserProps {
  email: string;
  username: string;
  usernameNormalized: string;
  passwordHash: string;
  role: UserRole;
  consentAt: Date;
  emailVerifiedAt?: Date;
  blockedReason?: string;
  created_at: Date;
  updated_at: Date;
}

export class User extends AggregateRoot<UserProps, string> {
  private constructor(id: UserId, props: UserProps) {
    super(id.value, props);
  }

  public static create(
    email: string,
    username: string,
    passwordHash: string,
    consentAt: Date,
    role: UserRole = 'player',
  ): User {
    const id = UserId.generate();
    const now = new Date();
    const trimmedUsername = username.trim();

    return new User(id, {
      email: User.normalizeEmail(email),
      username: trimmedUsername,
      usernameNormalized: User.normalizeUsername(trimmedUsername),
      passwordHash,
      role,
      consentAt,
      created_at: now,
      updated_at: now,
    });
  }

  public static restore(id: UserId, props: UserProps): User {
    return new User(id, props);
  }

  public static normalizeEmail(email: string): string {
    return email.toLowerCase().trim();
  }

  public static normalizeUsername(username: string): string {
    return username.toLowerCase().trim();
  }

  get email(): string {
    return this.props.email;
  }

  get username(): string {
    return this.props.username;
  }

  get usernameNormalized(): string {
    return this.props.usernameNormalized;
  }

  get password(): string {
    return this.props.passwordHash;
  }

  get role(): UserRole {
    return this.props.role;
  }

  get consentAt(): Date {
    return this.props.consentAt;
  }

  get emailVerifiedAt(): Date | undefined {
    return this.props.emailVerifiedAt;
  }

  get isEmailVerified(): boolean {
    return Boolean(this.props.emailVerifiedAt);
  }

  get blockedReason(): string | undefined {
    return this.props.blockedReason;
  }

  get created_at(): Date {
    return this.props.created_at;
  }

  get updated_at(): Date {
    return this.props.updated_at;
  }

  public verifyEmail(at: Date = new Date()): void {
    this.props.emailVerifiedAt = at;
    this.props.updated_at = at;
  }

  public changePassword(passwordHash: string, at: Date = new Date()): void {
    this.props.passwordHash = passwordHash;
    this.props.updated_at = at;
  }
}
