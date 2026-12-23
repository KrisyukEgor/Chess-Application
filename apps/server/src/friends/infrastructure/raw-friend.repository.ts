import { randomUUID } from 'node:crypto';

import type {
  Color,
  FriendInvitationStatus,
  FriendRequestStatus,
} from '@chess/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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

type CountRow = { count: number };

@Injectable()
export class RawFriendRepository implements IFriendRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findRequestById(id: string): Promise<FriendRequest | null> {
    const rows = await this.prisma.$queryRaw<RequestRow[]>`
      SELECT id, requester_id AS "requesterId", addressee_id AS "addresseeId", status,
             created_at AS "createdAt", responded_at AS "respondedAt"
      FROM friend_requests
      WHERE id = ${id}
      LIMIT 1
    `;
    const row = rows[0];
    return row ? this.toEntity(row) : null;
  }

  public async findRequestBetween(
    requesterId: string,
    addresseeId: string,
  ): Promise<FriendRequest | null> {
    const rows = await this.prisma.$queryRaw<RequestRow[]>`
      SELECT id, requester_id AS "requesterId", addressee_id AS "addresseeId", status,
             created_at AS "createdAt", responded_at AS "respondedAt"
      FROM friend_requests
      WHERE requester_id = ${requesterId} AND addressee_id = ${addresseeId}
      LIMIT 1
    `;
    const row = rows[0];
    return row ? this.toEntity(row) : null;
  }

  public async listRequests(
    userId: string,
    direction: RequestDirection,
  ): Promise<FriendRequest[]> {
    const column =
      direction === 'incoming' ? Prisma.sql`addressee_id` : Prisma.sql`requester_id`;
    const rows = await this.prisma.$queryRaw<RequestRow[]>(Prisma.sql`
      SELECT id, requester_id AS "requesterId", addressee_id AS "addresseeId", status,
             created_at AS "createdAt", responded_at AS "respondedAt"
      FROM friend_requests
      WHERE status = 'pending' AND ${column} = ${userId}
      ORDER BY created_at DESC
    `);
    return rows.map((row) => this.toEntity(row));
  }

  public async countOutgoing(userId: string): Promise<number> {
    const rows = await this.prisma.$queryRaw<CountRow[]>`
      SELECT COUNT(*)::int AS count
      FROM friend_requests
      WHERE requester_id = ${userId} AND status = 'pending'
    `;
    return rows[0]?.count ?? 0;
  }

  public async saveRequest(request: FriendRequest): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO friend_requests (id, requester_id, addressee_id, status, created_at, responded_at)
      VALUES (${request.id}, ${request.requesterId}, ${request.addresseeId}, ${request.status},
              ${request.createdAt}, ${request.respondedAt ?? null})
      ON CONFLICT (requester_id, addressee_id)
      DO UPDATE SET status = EXCLUDED.status, responded_at = EXCLUDED.responded_at
    `;
  }

  public async areFriends(userId: string, friendId: string): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM friendships
      WHERE (user_id = ${userId} AND friend_id = ${friendId})
         OR (user_id = ${friendId} AND friend_id = ${userId})
      LIMIT 1
    `;
    return rows.length > 0;
  }

  public async listFriendIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ friendId: string }[]>`
      SELECT CASE WHEN user_id = ${userId} THEN friend_id ELSE user_id END AS "friendId"
      FROM friendships
      WHERE user_id = ${userId} OR friend_id = ${userId}
    `;
    return rows.map((row) => row.friendId);
  }

  public async addFriendship(userId: string, friendId: string): Promise<void> {
    const [firstId, secondId] = userId < friendId ? [userId, friendId] : [friendId, userId];
    await this.prisma.$executeRaw`
      INSERT INTO friendships (id, user_id, friend_id)
      VALUES (${randomUUID()}, ${firstId}, ${secondId})
      ON CONFLICT DO NOTHING
    `;
  }

  public async removeFriendship(userId: string, friendId: string): Promise<void> {
    await this.prisma.$executeRaw`
      DELETE FROM friendships
      WHERE (user_id = ${userId} AND friend_id = ${friendId})
         OR (user_id = ${friendId} AND friend_id = ${userId})
    `;
  }

  public async removeRequestsBetween(userId: string, otherId: string): Promise<void> {
    await this.prisma.$executeRaw`
      DELETE FROM friend_requests
      WHERE (requester_id = ${userId} AND addressee_id = ${otherId})
         OR (requester_id = ${otherId} AND addressee_id = ${userId})
    `;
  }

  public async isBlocked(userId: string, blockedId: string): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM blocks
      WHERE user_id = ${userId} AND blocked_id = ${blockedId}
      LIMIT 1
    `;
    return rows.length > 0;
  }

  public async listBlockedIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ blockedId: string }[]>`
      SELECT blocked_id AS "blockedId" FROM blocks WHERE user_id = ${userId}
    `;
    return rows.map((row) => row.blockedId);
  }

  public async block(userId: string, blockedId: string): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO blocks (user_id, blocked_id)
      VALUES (${userId}, ${blockedId})
      ON CONFLICT (user_id, blocked_id) DO NOTHING
    `;
  }

  public async unblock(userId: string, blockedId: string): Promise<void> {
    await this.prisma.$executeRaw`
      DELETE FROM blocks WHERE user_id = ${userId} AND blocked_id = ${blockedId}
    `;
  }

  public async findInvitationById(id: string): Promise<FriendInvitation | null> {
    const rows = await this.prisma.$queryRaw<InvitationRow[]>`
      SELECT id, inviter_id AS "inviterId", invitee_id AS "inviteeId", color,
             time_control_minutes AS "timeControlMinutes",
             time_control_increment_seconds AS "timeControlIncrementSeconds",
             status, created_at AS "createdAt", expires_at AS "expiresAt"
      FROM friend_invitations
      WHERE id = ${id}
      LIMIT 1
    `;
    const row = rows[0];
    return row ? this.toInvitationEntity(row) : null;
  }

  public async findInvitationBetween(
    inviterId: string,
    inviteeId: string,
  ): Promise<FriendInvitation | null> {
    const rows = await this.prisma.$queryRaw<InvitationRow[]>`
      SELECT id, inviter_id AS "inviterId", invitee_id AS "inviteeId", color,
             time_control_minutes AS "timeControlMinutes",
             time_control_increment_seconds AS "timeControlIncrementSeconds",
             status, created_at AS "createdAt", expires_at AS "expiresAt"
      FROM friend_invitations
      WHERE inviter_id = ${inviterId} AND invitee_id = ${inviteeId}
      LIMIT 1
    `;
    const row = rows[0];
    return row ? this.toInvitationEntity(row) : null;
  }

  public async listInvitations(
    userId: string,
    direction: InvitationDirection,
  ): Promise<FriendInvitation[]> {
    const column =
      direction === 'incoming' ? Prisma.sql`invitee_id` : Prisma.sql`inviter_id`;
    const rows = await this.prisma.$queryRaw<InvitationRow[]>(Prisma.sql`
      SELECT id, inviter_id AS "inviterId", invitee_id AS "inviteeId", color,
             time_control_minutes AS "timeControlMinutes",
             time_control_increment_seconds AS "timeControlIncrementSeconds",
             status, created_at AS "createdAt", expires_at AS "expiresAt"
      FROM friend_invitations
      WHERE status = 'pending' AND expires_at > ${new Date()} AND ${column} = ${userId}
      ORDER BY created_at DESC
    `);
    return rows.map((row) => this.toInvitationEntity(row));
  }

  public async saveInvitation(invitation: FriendInvitation): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO friend_invitations (id, inviter_id, invitee_id, color,
                                      time_control_minutes, time_control_increment_seconds,
                                      status, created_at, expires_at)
      VALUES (${invitation.id}, ${invitation.inviterId}, ${invitation.inviteeId},
              ${invitation.color}, ${invitation.timeControl?.minutes ?? null},
              ${invitation.timeControl?.incrementSeconds ?? null},
              ${invitation.status}, ${invitation.createdAt}, ${invitation.expiresAt})
      ON CONFLICT (inviter_id, invitee_id)
      DO UPDATE SET status = EXCLUDED.status
    `;
  }

  public async deleteInvitationsBetween(userId: string, otherId: string): Promise<void> {
    await this.prisma.$executeRaw`
      DELETE FROM friend_invitations
      WHERE (inviter_id = ${userId} AND invitee_id = ${otherId})
         OR (inviter_id = ${otherId} AND invitee_id = ${userId})
    `;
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
