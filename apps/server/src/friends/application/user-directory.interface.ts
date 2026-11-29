export interface UserDirectoryEntry {
  id: string;
  username: string;
  online: boolean;
  inGame: boolean;
}

export interface IUserDirectory {
  search(prefix: string, limit: number, excludeIds: string[]): Promise<UserDirectoryEntry[]>;
  displayNames(ids: string[]): Promise<Record<string, string>>;
  onlineByIds(ids: string[]): Promise<Record<string, boolean>>;
  inGameByIds(ids: string[]): Promise<Record<string, boolean>>;
  isVisible(id: string): Promise<boolean>;
}
