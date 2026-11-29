import { UserId } from '@/auth/domain';
import type { PrismaService } from '@/shared/infrastructure';

import { PrismaUserRepository } from './prisma-user.repository';

const userId = UserId.generate().value;
const opponentId = UserId.generate().value;
const email = 'player@example.com';

function setup() {
  const prisma = {
    game: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'g1', whitePlayerId: userId, blackPlayerId: opponentId, status: 'in_progress' },
        { id: 'g2', whitePlayerId: opponentId, blackPlayerId: userId, status: 'finished' },
      ]),
      update: jest.fn().mockResolvedValue({}),
    },
    session: { deleteMany: jest.fn() },
    room: { deleteMany: jest.fn() },
    friendInvitation: { deleteMany: jest.fn() },
    friendRequest: { deleteMany: jest.fn() },
    friendship: { deleteMany: jest.fn() },
    block: { deleteMany: jest.fn() },
    emailToken: { deleteMany: jest.fn() },
    emailOutbox: { deleteMany: jest.fn() },
    user: { delete: jest.fn() },
    $transaction: jest.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  const repository = new PrismaUserRepository(prisma as unknown as PrismaService);
  return { prisma, repository };
}

describe('PrismaUserRepository.deleteAccount', () => {
  it('завершает активные партии поражением и помечает историю удалённым игроком', async () => {
    const { prisma, repository } = setup();

    await repository.deleteAccount(UserId.create(userId), email);

    expect(prisma.game.update).toHaveBeenCalledTimes(2);
    expect(prisma.game.update).toHaveBeenCalledWith({
      where: { id: 'g1' },
      data: {
        whiteName: 'Удалённый игрок',
        status: 'finished',
        winner: 'b',
        reason: 'resignation',
        finishedAt: expect.any(Date),
      },
    });
    expect(prisma.game.update).toHaveBeenCalledWith({
      where: { id: 'g2' },
      data: { blackName: 'Удалённый игрок' },
    });
  });

  it('удаляет связанные данные и саму учётную запись', async () => {
    const { prisma, repository } = setup();

    await repository.deleteAccount(UserId.create(userId), email);

    expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId } });
    expect(prisma.room.deleteMany).toHaveBeenCalled();
    expect(prisma.friendInvitation.deleteMany).toHaveBeenCalled();
    expect(prisma.friendRequest.deleteMany).toHaveBeenCalled();
    expect(prisma.friendship.deleteMany).toHaveBeenCalled();
    expect(prisma.block.deleteMany).toHaveBeenCalled();
    expect(prisma.emailToken.deleteMany).toHaveBeenCalledWith({ where: { userId } });
    expect(prisma.emailOutbox.deleteMany).toHaveBeenCalledWith({ where: { to: email } });
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: userId } });
  });
});
