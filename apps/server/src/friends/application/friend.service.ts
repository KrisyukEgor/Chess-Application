import { randomUUID } from 'node:crypto';

import type {
  Color,
  FriendInvitationDto,
  FriendListDto,
  FriendRequestDto,
  GameHistoryItemDto,
  TimeControlDto,
} from '@chess/shared';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  FriendInvitation,
  FriendRequest,
  FriendRequestAcceptedEvent,
  FriendRequestSentEvent,
  IFriendRepository,
  InvitationAcceptedEvent,
  InvitationDirection,
  InvitationSentEvent,
  RequestDirection,
} from '@/friends/domain';
import { EVENT_BUS, IEventBus } from '@/shared/application';

import {
  FRIEND_REPOSITORY,
  HISTORY_CLIENT,
  ROOM_CLIENT,
  USER_DIRECTORY,
} from './constants';
import type { IHistoryClient } from './history-client.interface';
import type { IRoomClient } from './room-client.interface';
import type { IUserDirectory } from './user-directory.interface';

const MAX_OUTGOING = 50;
const SEARCH_MIN_LENGTH = 2;
const SEARCH_LIMIT = 20;

@Injectable()
export class FriendService {
  constructor(
    @Inject(FRIEND_REPOSITORY)
    private readonly repository: IFriendRepository,
    @Inject(USER_DIRECTORY)
    private readonly users: IUserDirectory,
    @Inject(HISTORY_CLIENT)
    private readonly history: IHistoryClient,
    @Inject(EVENT_BUS)
    private readonly eventBus: IEventBus,
    @Inject(ROOM_CLIENT)
    private readonly rooms: IRoomClient,
  ) {}

  public async search(userId: string, query: string): Promise<FriendListDto> {
    if (query.trim().length < SEARCH_MIN_LENGTH) {
      throw new BadRequestException('Search query must contain at least 2 characters');
    }
    const blocked = await this.repository.listBlockedIds(userId);
    const entries = await this.users.search(query.trim(), SEARCH_LIMIT, [userId, ...blocked]);
    return { items: entries.map((entry) => ({ ...entry })) };
  }

  public async listFriends(userId: string): Promise<FriendListDto> {
    const ids = await this.repository.listFriendIds(userId);
    const names = await this.users.displayNames(ids);
    const [online, inGame] = await Promise.all([
      this.users.onlineByIds(ids),
      this.users.inGameByIds(ids),
    ]);
    return {
      items: ids.map((id) => ({
        id,
        username: names[id] ?? id,
        online: online[id] ?? false,
        inGame: inGame[id] ?? false,
      })),
    };
  }

  public async sendRequest(userId: string, addresseeId: string): Promise<FriendRequestDto> {
    if (userId === addresseeId) {
      throw new BadRequestException('Cannot send a friend request to yourself');
    }
    if (!(await this.users.isVisible(addresseeId))) {
      throw new NotFoundException('User not found');
    }
    if (await this.repository.isBlocked(userId, addresseeId)) {
      throw new ConflictException('User is blocked');
    }
    if (await this.repository.isBlocked(addresseeId, userId)) {
      throw new ConflictException('User has blocked you');
    }
    if (await this.repository.areFriends(userId, addresseeId)) {
      throw new ConflictException('Already friends');
    }
    const existing =
      (await this.repository.findRequestBetween(userId, addresseeId)) ??
      (await this.repository.findRequestBetween(addresseeId, userId));
    if (existing) {
      throw new ConflictException('Friend request already exists');
    }
    if ((await this.repository.countOutgoing(userId)) >= MAX_OUTGOING) {
      throw new ConflictException('Too many outgoing friend requests');
    }

    const request = this.runDomain(() =>
      FriendRequest.create(randomUUID(), userId, addresseeId),
    );
    await this.repository.saveRequest(request);
    const names = await this.users.displayNames([userId, addresseeId]);
    await this.eventBus.publish(
      new FriendRequestSentEvent(request.id, userId, addresseeId, names[userId] ?? userId),
    );
    return this.toDto([request], names)[0];
  }

  public async listRequests(
    userId: string,
    direction: RequestDirection,
  ): Promise<FriendRequestDto[]> {
    const requests = await this.repository.listRequests(userId, direction);
    const ids = requests.flatMap((request) => [request.requesterId, request.addresseeId]);
    return this.toDto(requests, await this.users.displayNames(ids));
  }

  public async acceptRequest(userId: string, requestId: string): Promise<FriendRequestDto> {
    const request = await this.findRequest(requestId);
    this.runDomain(() => request.accept(userId));
    await this.repository.saveRequest(request);
    await this.repository.removeRequestsBetween(userId, request.requesterId);
    await this.repository.addFriendship(userId, request.requesterId);
    await this.repository.addFriendship(request.requesterId, userId);
    const names = await this.users.displayNames([request.requesterId, userId]);
    await this.eventBus.publish(
      new FriendRequestAcceptedEvent(
        request.id,
        request.requesterId,
        userId,
        names[userId] ?? userId,
      ),
    );
    return this.toDto([request], names)[0];
  }

  public async declineRequest(userId: string, requestId: string): Promise<FriendRequestDto> {
    const request = await this.findRequest(requestId);
    this.runDomain(() => request.decline(userId));
    await this.repository.saveRequest(request);
    return this.toDto([request], await this.users.displayNames([request.requesterId, userId]))[0];
  }

  public async cancelRequest(userId: string, requestId: string): Promise<FriendRequestDto> {
    const request = await this.findRequest(requestId);
    this.runDomain(() => request.cancel(userId));
    await this.repository.saveRequest(request);
    return this.toDto([request], await this.users.displayNames([userId, request.addresseeId]))[0];
  }

  public async sendInvitation(
    userId: string,
    inviteeId: string,
    color: Color,
    timeControl?: TimeControlDto,
  ): Promise<FriendInvitationDto> {
    if (userId === inviteeId) {
      throw new BadRequestException('Cannot invite yourself');
    }
    if (!(await this.repository.areFriends(userId, inviteeId))) {
      throw new NotFoundException('Friend not found');
    }
    await this.ensureNotBlocked(userId, inviteeId);

    const existing = await this.findInvitationsBetween(userId, inviteeId);
    if (existing.some((item) => item.status === 'pending' && !item.isExpired())) {
      throw new ConflictException('Invitation already exists');
    }
    if (existing.length > 0) {
      await this.repository.deleteInvitationsBetween(userId, inviteeId);
    }

    const invitation = this.runDomain(() =>
      FriendInvitation.create(randomUUID(), userId, inviteeId, color, timeControl),
    );
    await this.repository.saveInvitation(invitation);
    const names = await this.users.displayNames([userId, inviteeId]);
    await this.eventBus.publish(
      new InvitationSentEvent(invitation.id, userId, inviteeId, names[userId] ?? userId),
    );
    return this.toInvitationDto([invitation], names)[0];
  }

  public async listInvitations(
    userId: string,
    direction: InvitationDirection,
  ): Promise<FriendInvitationDto[]> {
    const invitations = await this.repository.listInvitations(userId, direction);
    const ids = invitations.flatMap((invitation) => [
      invitation.inviterId,
      invitation.inviteeId,
    ]);
    return this.toInvitationDto(invitations, await this.users.displayNames(ids));
  }

  public async acceptInvitation(userId: string, id: string): Promise<FriendInvitationDto> {
    const invitation = await this.findInvitationFor(userId, id);
    if (invitation.inviteeId !== userId) {
      throw new NotFoundException('Invitation not found');
    }
    this.runDomain(() => invitation.accept(userId));
    if (!(await this.repository.areFriends(invitation.inviterId, userId))) {
      throw new NotFoundException('Friend not found');
    }
    await this.ensureNotBlocked(invitation.inviterId, userId);

    const room = await this.rooms.createRoom(invitation.inviterId, {
      creatorColor: invitation.color,
      ...(invitation.timeControl ? { timeControl: invitation.timeControl } : {}),
      allowObservers: false,
    });
    await this.rooms.joinRoom(
      room.id,
      userId,
      invitation.color === 'w' ? 'black' : 'white',
    );
    await this.repository.saveInvitation(invitation);
    const names = await this.users.displayNames([invitation.inviterId, userId]);
    await this.eventBus.publish(
      new InvitationAcceptedEvent(
        invitation.id,
        invitation.inviterId,
        userId,
        names[userId] ?? userId,
        room.code,
      ),
    );
    return {
      ...this.toInvitationDto([invitation], names)[0],
      roomId: room.id,
      roomCode: room.code,
    };
  }

  public async cancelInvitation(userId: string, id: string): Promise<FriendInvitationDto> {
    const invitation = await this.findInvitationFor(userId, id);
    if (invitation.inviterId !== userId) {
      throw new NotFoundException('Invitation not found');
    }
    this.runDomain(() => invitation.cancel(userId));
    await this.repository.saveInvitation(invitation);
    return this.toInvitationDto(
      [invitation],
      await this.users.displayNames([invitation.inviterId, invitation.inviteeId]),
    )[0];
  }

  public async declineInvitation(userId: string, id: string): Promise<FriendInvitationDto> {
    const invitation = await this.findInvitationFor(userId, id);
    if (invitation.inviteeId !== userId) {
      throw new NotFoundException('Invitation not found');
    }
    this.runDomain(() => invitation.decline(userId));
    await this.repository.saveInvitation(invitation);
    return this.toInvitationDto(
      [invitation],
      await this.users.displayNames([invitation.inviterId, invitation.inviteeId]),
    )[0];
  }

  public async removeFriend(userId: string, friendId: string): Promise<void> {
    if (!(await this.repository.areFriends(userId, friendId))) {
      throw new NotFoundException('Friend not found');
    }
    await this.repository.removeFriendship(userId, friendId);
    await this.repository.removeFriendship(friendId, userId);
    await this.repository.removeRequestsBetween(userId, friendId);
  }

  public async block(userId: string, blockedId: string): Promise<void> {
    if (userId === blockedId) throw new BadRequestException('Cannot block yourself');
    if (!(await this.users.isVisible(blockedId))) throw new NotFoundException('User not found');

    await this.repository.removeFriendship(userId, blockedId);
    await this.repository.removeFriendship(blockedId, userId);
    await this.repository.removeRequestsBetween(userId, blockedId);
    await this.repository.block(userId, blockedId);
  }

  public async unblock(userId: string, blockedId: string): Promise<void> {
    await this.repository.unblock(userId, blockedId);
  }

  public async areFriends(userId: string, otherId: string): Promise<boolean> {
    return this.repository.areFriends(userId, otherId);
  }

  public async friendGames(
    userId: string,
    friendId: string,
  ): Promise<GameHistoryItemDto[]> {
    if (!(await this.repository.areFriends(userId, friendId))) {
      throw new NotFoundException('Friend not found');
    }
    return this.history.listWithOpponent(userId, friendId);
  }

  private async findRequest(id: string): Promise<FriendRequest> {
    const request = await this.repository.findRequestById(id);
    if (!request) throw new NotFoundException('Friend request not found');
    return request;
  }

  private async findInvitationsBetween(
    userId: string,
    otherId: string,
  ): Promise<FriendInvitation[]> {
    const found = await Promise.all([
      this.repository.findInvitationBetween(userId, otherId),
      this.repository.findInvitationBetween(otherId, userId),
    ]);
    return found.filter((item): item is FriendInvitation => item !== null);
  }

  private async findInvitationFor(userId: string, id: string): Promise<FriendInvitation> {
    const invitation = await this.repository.findInvitationById(id);
    if (
      !invitation ||
      invitation.status !== 'pending' ||
      invitation.isExpired() ||
      (invitation.inviterId !== userId && invitation.inviteeId !== userId)
    ) {
      throw new NotFoundException('Invitation not found');
    }
    return invitation;
  }

  private async ensureNotBlocked(userId: string, otherId: string): Promise<void> {
    if (
      (await this.repository.isBlocked(userId, otherId)) ||
      (await this.repository.isBlocked(otherId, userId))
    ) {
      throw new ConflictException('Friend is blocked');
    }
  }

  private toInvitationDto(
    invitations: FriendInvitation[],
    names: Record<string, string>,
  ): FriendInvitationDto[] {
    return invitations.map((invitation) => {
      const timeControl = invitation.timeControl;
      return {
        id: invitation.id,
        inviterId: invitation.inviterId,
        inviteeId: invitation.inviteeId,
        color: invitation.color,
        ...(timeControl
          ? {
              timeControlMinutes: timeControl.minutes,
              timeControlIncrementSeconds: timeControl.incrementSeconds,
            }
          : {}),
        status: invitation.status,
        createdAt: invitation.createdAt.toISOString(),
        expiresAt: invitation.expiresAt.toISOString(),
        inviterName: names[invitation.inviterId],
        inviteeName: names[invitation.inviteeId],
      };
    });
  }

  private runDomain<T>(action: () => T): T {
    try {
      return action();
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid friend action',
      );
    }
  }

  private toDto(
    requests: FriendRequest[],
    names: Record<string, string>,
  ): FriendRequestDto[] {
    return requests.map((request) => ({
      id: request.id,
      requesterId: request.requesterId,
      addresseeId: request.addresseeId,
      status: request.status,
      createdAt: request.createdAt.toISOString(),
      requesterName: names[request.requesterId],
      addresseeName: names[request.addresseeId],
    }));
  }
}
