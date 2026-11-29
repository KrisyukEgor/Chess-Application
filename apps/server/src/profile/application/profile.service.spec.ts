import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

import { IProfileRepository, ProfileUser } from '@/profile/domain';

import { ProfileService } from './profile.service';

const id = 'user-1';
const user: ProfileUser = {
  id,
  username: 'Player1',
  role: 'player',
  countryCode: 'RU',
};

const repository: IProfileRepository = {
  findUser: async () => user,
  findUsernameOwner: async () => null,
  updateUser: async (_id, changes) => ({ ...user, ...changes }),
  findCountry: async (code) =>
    code === 'RU' ? { code: 'RU', nameRu: 'Россия', nameEn: 'Russia' } : null,
  listCountries: async () => [],
  statsFor: async () => ({
    games: 2,
    wins: 1,
    losses: 0,
    draws: 1,
    byCategory: { blitz: 2 },
    byColor: {
      w: { games: 1, wins: 0, losses: 0, draws: 1 },
      b: { games: 1, wins: 1, losses: 0, draws: 0 },
    },
  }),
};

describe('ProfileService', () => {
  it('Отдаёт профиль без почты и со статистикой', async () => {
    const profile = await new ProfileService(repository).getPublic(id);

    expect(profile).not.toHaveProperty('email');
    expect(profile.country?.code).toBe('RU');
    expect(profile.stats).toEqual({
      games: 2,
      wins: 1,
      losses: 0,
      draws: 1,
      byCategory: { blitz: 2 },
      byColor: {
        w: { games: 1, wins: 0, losses: 0, draws: 1 },
        b: { games: 1, wins: 1, losses: 0, draws: 0 },
      },
    });
  });

  it('Скрывает профили админов и заблокированных', async () => {
    const admin = new ProfileService({
      ...repository,
      findUser: async () => ({ ...user, role: 'admin' }),
    });
    await expect(admin.getPublic(id)).rejects.toBeInstanceOf(NotFoundException);

    const blocked = new ProfileService({
      ...repository,
      findUser: async () => ({ ...user, blockedReason: 'spam' }),
    });
    await expect(blocked.getPublic(id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('Отклоняет занятое имя и неизвестную страну', async () => {
    const service = new ProfileService({
      ...repository,
      findUsernameOwner: async () => ({ id: 'other' }),
    });
    await expect(service.update(id, { username: 'newname' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(service.update(id, { countryCode: 'XX' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
