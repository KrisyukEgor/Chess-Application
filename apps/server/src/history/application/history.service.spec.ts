import { NotFoundException } from '@nestjs/common';

import type { HistoryRecord, IHistoryRepository } from '@/history/domain';

import { HistoryService } from './history.service';
import type { IUserClient } from './user-client.interface';

function makeRecord(id: string, overrides: Partial<HistoryRecord> = {}): HistoryRecord {
  return {
    id,
    whitePlayerId: 'u1',
    blackPlayerId: 'u2',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    status: 'finished',
    turn: 'w',
    moves: [],
    winner: 'w',
    rated: true,
    timeControl: { minutes: 5, incrementSeconds: 3 },
    startedAt: new Date('2026-11-28T12:00:00.000Z'),
    ...overrides,
  };
}

class FakeRepository implements IHistoryRepository {
  public readonly imported: HistoryRecord[] = [];
  public batches = 0;
  public importedTotal = 0;

  constructor(private readonly records: HistoryRecord[]) {}

  public async findByPlayer(userId: string): Promise<HistoryRecord[]> {
    return this.records.filter(
      (record) => record.whitePlayerId === userId || record.blackPlayerId === userId,
    );
  }

  public async findById(id: string): Promise<HistoryRecord | null> {
    return this.records.find((record) => record.id === id) ?? null;
  }

  public async countImported(): Promise<number> {
    return this.importedTotal;
  }

  public async countImportedBatchesSince(): Promise<number> {
    return this.batches;
  }

  public async saveImported(records: HistoryRecord[]): Promise<void> {
    this.imported.push(...records);
    this.importedTotal += records.length;
  }
}

class FakeUsers implements IUserClient {
  public friend = false;

  public async displayNames(ids: string[]): Promise<Record<string, string>> {
    return Object.fromEntries(ids.map((id) => [id, `name-${id}`]));
  }

  public async isFriend(): Promise<boolean> {
    return this.friend;
  }
}

describe('HistoryService', () => {
  const records = [
    makeRecord('win', { startedAt: new Date('2026-11-28T12:00:00.000Z') }),
    makeRecord('loss', {
      winner: 'b',
      timeControl: { minutes: 1, incrementSeconds: 0 },
      startedAt: new Date('2026-11-27T12:00:00.000Z'),
    }),
    makeRecord('draw', {
      winner: 'draw',
      timeControl: undefined,
      rated: false,
      startedAt: new Date('2026-11-26T12:00:00.000Z'),
    }),
  ];
  const users = new FakeUsers();
  const service = new HistoryService(new FakeRepository(records), users);

  it('Фильтрует по категории и результату и отдаёт страницу', async () => {
    const page = await service.list('u1', {
      page: 1,
      limit: 20,
      category: 'bullet',
      result: 'loss',
    });

    expect(page.total).toBe(1);
    expect(page.records.map((record) => record.id)).toEqual(['loss']);
  });

  it('Не отдаёт партии другим игрокам', async () => {
    await expect(service.detail('u3', 'win')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('Пускает друга, когда подсистема друзей его подтверждает', async () => {
    users.friend = true;
    await expect(service.detail('u3', 'win')).resolves.toMatchObject({ id: 'win' });
    users.friend = false;
  });

  it('Отказывает в PGN для отменённой партии', async () => {
    const aborted = new HistoryService(
      new FakeRepository([makeRecord('aborted', { reason: 'aborted' })]),
      users,
    );

    await expect(aborted.exportPgn('u1', 'aborted')).rejects.toMatchObject({
      response: { code: 'PGN_ABORTED_NOT_EXPORTABLE' },
    });
  });

  it('Экспортирует PGN с именами игроков', async () => {
    const pgn = await service.exportPgn('u1', 'win');

    expect(pgn).toContain('[White "name-u1"]');
    expect(pgn).toContain('[Black "name-u2"]');
    expect(pgn).toContain('[Result "1-0"]');
  });

  const samplePgn = [
    '[Event "Import test"]',
    '',
    '[White "Alice"]',
    '[Black "Bob"]',
    '[Result "1-0"]',
    '[Date "2026.11.28"]',
    '',
    '1. f3 e5 2. g4 Qh4# 1-0',
  ].join('\n');

  it('Импортирует PGN и помечает владельца и батч', async () => {
    const repo = new FakeRepository([]);
    const importing = new HistoryService(repo, users);
    const result = await importing.importPgn('u1', samplePgn);

    expect(result.imported).toBe(1);
    expect(repo.imported[0]).toMatchObject({
      importedById: 'u1',
      isImported: true,
      whiteName: 'Alice',
      winner: 'w',
    });
    expect(repo.imported[0].importBatchId).toBeTruthy();
  });

  it('Ограничивает пять импортов в час', async () => {
    const repo = new FakeRepository([]);
    repo.batches = 5;

    await expect(
      new HistoryService(repo, users).importPgn('u1', samplePgn),
    ).rejects.toMatchObject({ response: { code: 'IMPORT_RATE_LIMIT' } });
  });

  it('Сохраняет корректные партии и возвращает ошибки по остальным', async () => {
    const repo = new FakeRepository([]);
    const importing = new HistoryService(repo, users);
    const broken = samplePgn.replace('2. g4 Qh4#', '2. Zz9 Qh4#');
    const result = await importing.importPgn('u1', `${samplePgn}\n\n${broken}`);

    expect(result.imported).toBe(1);
    expect(result.errors).toMatchObject([{ game: 2, move: 3 }]);
  });

  it('Экспортирует все доступные партии одним PGN, кроме отменённых', async () => {
    const repo = new FakeRepository([
      makeRecord('win'),
      makeRecord('lost', { winner: 'b' }),
      makeRecord('aborted', { reason: 'aborted' }),
    ]);
    const pgn = await new HistoryService(repo, users).exportAllPgn('u1', {
      page: 1,
      limit: 20,
    });

    expect(pgn).toContain('[Result "1-0"]');
    expect(pgn).toContain('[Result "0-1"]');
    expect(pgn).not.toContain('Aborted');
  });

  it('Не пускает друга к импортированной партии', async () => {
    users.friend = true;
    const repo = new FakeRepository([makeRecord('imported', { isImported: true })]);

    await expect(
      new HistoryService(repo, users).detail('u3', 'imported'),
    ).rejects.toBeInstanceOf(NotFoundException);
    users.friend = false;
  });
});
