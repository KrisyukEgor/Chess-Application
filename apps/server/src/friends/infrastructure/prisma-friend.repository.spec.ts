import type { PrismaService } from '@/shared/infrastructure';

import { PrismaFriendRepository } from './prisma-friend.repository';

type Row = { id: string; userId: string; friendId: string };
type Pair = Partial<{ userId: string; friendId: string }>;
type Where = { OR: Pair[] };

class FakeFriendshipStore {
  public rows: Row[] = [];
  private seq = 0;

  private matches(row: Row, where: Where): boolean {
    return where.OR.some(
      (pair) =>
        (pair.userId === undefined || row.userId === pair.userId) &&
        (pair.friendId === undefined || row.friendId === pair.friendId),
    );
  }

  public async findFirst({ where }: { where: Where }): Promise<Row | null> {
    return this.rows.find((row) => this.matches(row, where)) ?? null;
  }

  public async findMany({ where }: { where: Where }): Promise<Row[]> {
    return this.rows.filter((row) => this.matches(row, where));
  }

  public async createMany({
    data,
    skipDuplicates,
  }: {
    data: Array<{ userId: string; friendId: string }>;
    skipDuplicates?: boolean;
  }): Promise<{ count: number }> {
    let count = 0;
    for (const entry of data) {
      const duplicate = this.rows.some(
        (row) =>
          (row.userId === entry.userId && row.friendId === entry.friendId) ||
          (row.userId === entry.friendId && row.friendId === entry.userId),
      );
      if (duplicate) {
        if (skipDuplicates) continue;
        throw new Error('unique pair violation');
      }
      this.rows.push({ id: `f${++this.seq}`, ...entry });
      count += 1;
    }
    return { count };
  }

  public async deleteMany({ where }: { where: Where }): Promise<{ count: number }> {
    const before = this.rows.length;
    this.rows = this.rows.filter((row) => !this.matches(row, where));
    return { count: before - this.rows.length };
  }
}

const createRepository = (store: FakeFriendshipStore): PrismaFriendRepository =>
  new PrismaFriendRepository({ friendship: store } as unknown as PrismaService);

describe('PrismaFriendRepository', () => {
  it('хранит одну дружбу на неупорядоченную пару и читает её в обе стороны', async () => {
    const store = new FakeFriendshipStore();
    const repository = createRepository(store);

    await repository.addFriendship('u1', 'u2');
    await repository.addFriendship('u2', 'u1');

    expect(store.rows).toHaveLength(1);
    expect(await repository.areFriends('u1', 'u2')).toBe(true);
    expect(await repository.areFriends('u2', 'u1')).toBe(true);
    expect(await repository.listFriendIds('u1')).toEqual(['u2']);
    expect(await repository.listFriendIds('u2')).toEqual(['u1']);
  });

  it('удаляет дружбу независимо от направления', async () => {
    const store = new FakeFriendshipStore();
    const repository = createRepository(store);
    await repository.addFriendship('u1', 'u2');

    await repository.removeFriendship('u2', 'u1');

    expect(store.rows).toHaveLength(0);
    expect(await repository.areFriends('u1', 'u2')).toBe(false);
  });

  it('распознаёт дружбу, сохранённую в старом обратном направлении', async () => {
    const store = new FakeFriendshipStore();
    store.rows.push({ id: 'legacy', userId: 'u2', friendId: 'u1' });
    const repository = createRepository(store);

    await repository.addFriendship('u1', 'u2');

    expect(store.rows).toHaveLength(1);
    expect(await repository.areFriends('u1', 'u2')).toBe(true);
    expect(await repository.listFriendIds('u1')).toEqual(['u2']);
    expect(await repository.listFriendIds('u2')).toEqual(['u1']);
  });
});
