import { AggregateRoot } from '@/shared/domain';

import { UserId } from '../value-objects/user-id.vo';

export interface UserProps {
  email: string;
  username: string;
  passwordHash: string;
  refreshToken?: string;
  created_at: Date;
  updated_at: Date;
}

export class User extends AggregateRoot<UserProps, string> {
  private constructor(id: UserId, props: UserProps) {
    super(id.value, props);
  }

  public static create(email: string, passwordHash: string, username?: string): User {
    const id = UserId.generate();
    const now = new Date();
    const resolvedUsername = username?.trim() || email.split('@')[0];

    return new User(id, {
      email: email.toLowerCase().trim(),
      username: resolvedUsername,
      passwordHash,
      created_at: now,
      updated_at: now,
    });
  }

  public static restore(id: UserId, props: UserProps): User {
    return new User(id, props);
  }

  get email(): string {
    return this.props.email;
  }

  get username(): string {
    return this.props.username;
  }

  get password(): string {
    return this.props.passwordHash;
  }

  get refreshToken(): string | undefined {
    return this.props.refreshToken;
  }

  get created_at(): Date {
    return this.props.created_at;
  }

  get updated_at(): Date {
    return this.props.updated_at;
  }

  public setRefreshToken(token: string): void {
    this.props.refreshToken = token;
    this.props.updated_at = new Date();
  }

  public clearRefreshToken(): void {
    this.props.refreshToken = undefined;
    this.props.updated_at = new Date();
  }
}
