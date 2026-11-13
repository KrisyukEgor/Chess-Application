export interface SessionProps {
  userId: string;
  familyId: string;
  refreshTokenHash: string;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  userAgent?: string;
  ip?: string;
  usedAt?: Date;
  revokedAt?: Date;
}

export class Session {
  private constructor(
    private readonly _id: string,
    private props: SessionProps,
  ) {}

  public static create(id: string, props: SessionProps): Session {
    return new Session(id, props);
  }

  public static restore(id: string, props: SessionProps): Session {
    return new Session(id, props);
  }

  get id(): string {
    return this._id;
  }

  get userId(): string {
    return this.props.userId;
  }

  get familyId(): string {
    return this.props.familyId;
  }

  get refreshTokenHash(): string {
    return this.props.refreshTokenHash;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get lastUsedAt(): Date {
    return this.props.lastUsedAt;
  }

  get expiresAt(): Date {
    return this.props.expiresAt;
  }

  get userAgent(): string | undefined {
    return this.props.userAgent;
  }

  get ip(): string | undefined {
    return this.props.ip;
  }

  get usedAt(): Date | undefined {
    return this.props.usedAt;
  }

  get revokedAt(): Date | undefined {
    return this.props.revokedAt;
  }

  public isActive(at: Date = new Date()): boolean {
    return !this.props.revokedAt && this.props.expiresAt > at;
  }

  public markUsed(at: Date = new Date()): void {
    this.props.usedAt = at;
    this.props.lastUsedAt = at;
  }

  public touch(at: Date = new Date()): void {
    this.props.lastUsedAt = at;
  }

  public revoke(at: Date = new Date()): void {
    this.props.revokedAt = at;
  }
}
