export interface IUserClient {
  displayNames(userIds: string[]): Promise<Record<string, string>>;
  isFriend(viewerId: string, ownerId: string): Promise<boolean>;
}
