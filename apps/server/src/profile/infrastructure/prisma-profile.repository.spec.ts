import type { PrismaService } from '@/shared/infrastructure';

import { PrismaProfileRepository } from './prisma-profile.repository';

describe('PrismaProfileRepository.statsFor', () => {
  it('считает статистику по цветам относительно запрошенного игрока', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        winner: 'w',
        whitePlayerId: 'u1',
        blackPlayerId: 'u2',
        timeControlMinutes: 3,
        timeControlIncrementSeconds: 2,
      },
      {
        winner: 'w',
        whitePlayerId: 'u3',
        blackPlayerId: 'u1',
        timeControlMinutes: 3,
        timeControlIncrementSeconds: 2,
      },
      {
        winner: 'draw',
        whitePlayerId: 'u2',
        blackPlayerId: 'u1',
        timeControlMinutes: null,
        timeControlIncrementSeconds: null,
      },
    ]);
    const repository = new PrismaProfileRepository({
      game: { findMany },
    } as unknown as PrismaService);

    const stats = await repository.statsFor('u1');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ whitePlayerId: 'u1' }, { blackPlayerId: 'u1' }],
          status: 'finished',
        },
      }),
    );
    expect(stats).toMatchObject({
      games: 3,
      wins: 1,
      losses: 1,
      draws: 1,
      byColor: {
        w: { games: 1, wins: 1, losses: 0, draws: 0 },
        b: { games: 2, wins: 0, losses: 1, draws: 1 },
      },
    });
  });
});
