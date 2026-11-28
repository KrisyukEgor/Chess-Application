import type { HistoryRecord } from './history-record';

export interface IHistoryRepository {
  findByPlayer(userId: string): Promise<HistoryRecord[]>;
  findById(id: string): Promise<HistoryRecord | null>;
  countImported(userId: string): Promise<number>;
  countImportedBatchesSince(userId: string, since: Date): Promise<number>;
  saveImported(records: HistoryRecord[]): Promise<void>;
}
