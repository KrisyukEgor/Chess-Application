import type { AdminSettingsDto } from '@chess/shared';

export interface ISettingsProvider {
  get(key: keyof AdminSettingsDto): Promise<number>;
}
