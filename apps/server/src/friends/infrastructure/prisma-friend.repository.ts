import type {
  Color,
  FriendInvitationStatus,
  FriendRequestStatus,
} from '@chess/shared';
import { Injectable } from '@nestjs/common';

import type { InvitationDirection, RequestDirection } from '@/friends/domain';
import {
  FriendInvitation,
  FriendRequest,
  IFriendRepository,
} from '@/friends/domain';
import { PrismaService } from '@/shared/infrastructure';

type RequestRow = {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: string;
  createdAt: Date;
  respondedAt: Date | null;
};

type InvitationRow = {
  id: string;
  inviterId: string;
  inviteeId: string;
  color: string;
  timeControlMinutes: number | null;
  timeControlIncrementSeconds: number | null;
  status: string;
  createdAt: Date;
  expiresAt: Date;
};

@Injectable()
export class PrismaFriendRepository implements IFriendRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findRequestById(id: string): Promise<FriendRequest | null> {
    const row = await this.prisma.friendRequest.findUnique({ where: { id } });
    return row ? this.toEntity(row) : null;
  }

  public async findRequestBetween(
    requesterId: string,
    addresseeId: string,
  ): Promise<FriendRequest | null> {
    const row = await this.prisma.friendRequest.findUnique({
      where: { requesterId_addresseeId: { requesterId, addresseeId } },
    });
    return row ? this.toEntity(row) : null;
  }

  public async listRequests(
    userId: string,
    direction: RequestDirection,
  ): Promise<FriendRequest[]> {
    const rows = await this.prisma.friendRequest.findMany({
      where: {
        status: 'pending',
        ...(direction === 'incoming' ? { addresseeId: userId } : { requesterId: userId }),
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toEntity(row));
  }

  public async countOutgoing(userId: string): Promise<number> {
    return this.prisma.friendRequest.count({
      where: { requesterId: userId, status: 'pending' },
    });
  }

  public async saveRequest(request: FriendRequest): Promise<void> {
    await this.prisma.friendRequest.upsert({
      where: {
        requesterId_addresseeId: {
          requesterId: request.requesterId,
          addresseeId: request.addresseeId,
        },
      },
      create: {
        id: request.id,
        requesterId: request.requesterId,
        addresseeId: request.addresseeId,
        status: request.status,
        createdAt: request.createdAt,
        respondedAt: request.respondedAt,
      },
      update: {
        status: request.status,
        respondedAt: request.respondedAt,
      },
    });
  }

  public async areFriends(userId: string, friendId: string): Promise<boolean> {
    const friendship = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { userId, friendId },
          { userId: friendId, friendId: userId },
        ],
      },
      select: { id: true },
    });
    return Boolean(friendship);
  }

  public async listFriendIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.friendship.findMany({
      where: { OR: [{ userId }, { friendId: userId }] },
      select: { userId: true, friendId: true },
    });
    return rows.map((row) => (row.userId === userId ? row.friendId : row.userId));
  }

  public async addFriendship(userId: string, friendId: string): Promise<void> {
    const [firstId, secondId] = this.canonicalPair(userId, friendId);
    await this.prisma.friendship.createMany({
      data: [{ userId: firstId, friendId: secondId }],
      skipDuplicates: true,
    });
  }

  public async removeFriendship(userId: string, friendId: string): Promise<void> {
    const [firstId, secondId] = this.canonicalPair(userId, friendId);
    await this.prisma.friendship.deleteMany({
      where: {
        OR: [
          { userId: firstId, friendId: secondId },
          { userId: secondId, friendId: firstId },
        ],
      },
    });
  }

  private canonicalPair(userId: string, friendId: string): [string, string] {
    return userId < friendId ? [userId, friendId] : [friendId, userId];
  }

  public async removeRequestsBetween(userId: string, otherId: string): Promise<void> {
    await this.prisma.friendRequest.deleteMany({
      where: {
        OR: [
          { requesterId: userId, addresseeId: otherId },
          { requesterId: otherId, addresseeId: userId },
        ],
      },
    });
  }

  public async isBlocked(userId: string, blockedId: string): Promise<boolean> {
    const block = await this.prisma.block.findUnique({
      where: { userId_blockedId: { userId, blockedId } },
    });
    return Boolean(block);
  }

  public async listBlockedIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.block.findMany({
      where: { userId },
      select: { blockedId: true },
    });
    return rows.map((row) => row.blockedId);
  }

  public async block(userId: string, blockedId: string): Promise<void> {
    await this.prisma.block.upsert({
      where: { userId_blockedId: { userId, blockedId } },
      create: { userId, blockedId },
      update: {},
    });
  }

  public async unblock(userId: string, blockedId: string): Promise<void> {
    await this.prisma.block.deleteMany({ where: { userId, blockedId } });
  }

  public async findInvitationById(id: string): Promise<FriendInvitation | null> {
    const row = await this.prisma.friendInvitation.findUnique({ where: { id } });
    return row ? this.toInvitationEntity(row) : null;
  }

  public async findInvitationBetween(
    inviterId: string,
    inviteeId: string,
  ): Promise<FriendInvitation | null> {
    const row = await this.prisma.friendInvitation.findUnique({
      where: { inviterId_inviteeId: { inviterId, inviteeId } },
    });
    return row ? this.toInvitationEntity(row) : null;
  }

  public async listInvitations(
    userId: string,
    direction: InvitationDirection,
  ): Promise<FriendInvitation[]> {
    const rows = await this.prisma.friendInvitation.findMany({
      where: {
        status: 'pending',
        expiresAt: { gt: new Date() },
        ...(direction === 'incoming' ? { inviteeId: userId } : { inviterId: userId }),
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toInvitationEntity(row));
  }

  public async saveInvitation(invitation: FriendInvitation): Promise<void> {
    await this.prisma.friendInvitation.upsert({
      where: {
        inviterId_inviteeId: {
          inviterId: invitation.inviterId,
          inviteeId: invitation.inviteeId,
        },
      },
      create: {
        id: invitation.id,
        inviterId: invitation.inviterId,
        inviteeId: invitation.inviteeId,
        color: invitation.color,
        timeControlMinutes: invitation.timeControl?.minutes,
        timeControlIncrementSeconds: invitation.timeControl?.incrementSeconds,
        status: invitation.status,
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
      },
      update: { status: invitation.status },
    });
  }

  public async deleteInvitationsBetween(userId: string, otherId: string): Promise<void> {
    await this.prisma.friendInvitation.deleteMany({
      where: {
        OR: [
          { inviterId: userId, inviteeId: otherId },
          { inviterId: otherId, inviteeId: userId },
        ],
      },
    });
  }

  private toInvitationEntity(row: InvitationRow): FriendInvitation {
    return FriendInvitation.restore(row.id, {
      inviterId: row.inviterId,
      inviteeId: row.inviteeId,
      color: row.color as Color,
      timeControlMinutes: row.timeControlMinutes ?? undefined,
      timeControlIncrementSeconds: row.timeControlIncrementSeconds ?? undefined,
      status: row.status as FriendInvitationStatus,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
    });
  }

  private toEntity(row: RequestRow): FriendRequest {
    return FriendRequest.restore(row.id, {
      requesterId: row.requesterId,
      addresseeId: row.addresseeId,
      status: row.status as FriendRequestStatus,
      createdAt: row.createdAt,
      respondedAt: row.respondedAt ?? undefined,
    });
  }
}
