import type {
  FriendInvitationDto,
  FriendListDto,
  FriendRequestDto,
  GameHistoryItemDto,
} from '@chess/shared';
import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser, UseAuth } from '@/auth';
import { FriendService } from '@/friends/application';

import {
  CreateInvitationDto,
  FriendIdDto,
  FriendSearchDto,
  RequestDirectionDto,
} from './dto';

@ApiTags('friends')
@ApiBearerAuth()
@UseAuth()
@Controller('friends')
export class FriendController {
  constructor(private readonly friends: FriendService) {}

  @Get('search')
  @ApiOperation({ summary: 'Поиск игроков по началу имени' })
  @ApiOkResponse({ description: 'Список найденных игроков с онлайн-статусом' })
  public search(
    @CurrentUser('sub') userId: string,
    @Query() query: FriendSearchDto,
  ): Promise<FriendListDto> {
    return this.friends.search(userId, query.q);
  }

  @Get()
  @ApiOperation({ summary: 'Список друзей' })
  public list(@CurrentUser('sub') userId: string): Promise<FriendListDto> {
    return this.friends.listFriends(userId);
  }

  @Get('requests')
  @ApiOperation({ summary: 'Входящие и исходящие заявки' })
  public requests(
    @CurrentUser('sub') userId: string,
    @Query() query: RequestDirectionDto,
  ): Promise<FriendRequestDto[]> {
    return this.friends.listRequests(userId, query.direction ?? 'incoming');
  }

  @Post('requests')
  @ApiOperation({ summary: 'Отправить заявку в друзья' })
  public send(
    @CurrentUser('sub') userId: string,
    @Body() body: FriendIdDto,
  ): Promise<FriendRequestDto> {
    return this.friends.sendRequest(userId, body.userId);
  }

  @Post('requests/:id/accept')
  @ApiOperation({ summary: 'Принять заявку' })
  public accept(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ): Promise<FriendRequestDto> {
    return this.friends.acceptRequest(userId, id);
  }

  @Post('requests/:id/decline')
  @ApiOperation({ summary: 'Отклонить заявку' })
  public decline(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ): Promise<FriendRequestDto> {
    return this.friends.declineRequest(userId, id);
  }

  @Post('requests/:id/cancel')
  @ApiOperation({ summary: 'Отменить свою заявку' })
  public cancel(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ): Promise<FriendRequestDto> {
    return this.friends.cancelRequest(userId, id);
  }

  @Post('invitations')
  @ApiOperation({ summary: 'Пригласить друга в игру' })
  public invite(
    @CurrentUser('sub') userId: string,
    @Body() body: CreateInvitationDto,
  ): Promise<FriendInvitationDto> {
    return this.friends.sendInvitation(userId, body.userId, body.color, body.timeControl);
  }

  @Get('invitations')
  @ApiOperation({ summary: 'Входящие и исходящие приглашения в игру' })
  public invitations(
    @CurrentUser('sub') userId: string,
    @Query() query: RequestDirectionDto,
  ): Promise<FriendInvitationDto[]> {
    return this.friends.listInvitations(userId, query.direction ?? 'incoming');
  }

  @Post('invitations/:id/accept')
  @ApiOperation({ summary: 'Принять приглашение и создать комнату' })
  public acceptInvitation(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ): Promise<FriendInvitationDto> {
    return this.friends.acceptInvitation(userId, id);
  }

  @Post('invitations/:id/cancel')
  @ApiOperation({ summary: 'Отменить своё приглашение' })
  public cancelInvitation(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ): Promise<FriendInvitationDto> {
    return this.friends.cancelInvitation(userId, id);
  }

  @Post('invitations/:id/decline')
  @ApiOperation({ summary: 'Отклонить приглашение' })
  public declineInvitation(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ): Promise<FriendInvitationDto> {
    return this.friends.declineInvitation(userId, id);
  }

  @Get(':id/games')
  @ApiOperation({ summary: 'Партии друга (кроме импортированных)' })
  public games(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ): Promise<GameHistoryItemDto[]> {
    return this.friends.friendGames(userId, id);
  }

  @Post(':id/block')
  @ApiOperation({ summary: 'Заблокировать игрока' })
  public block(@CurrentUser('sub') userId: string, @Param('id') id: string): Promise<void> {
    return this.friends.block(userId, id);
  }

  @Delete(':id/block')
  @ApiOperation({ summary: 'Снять блокировку' })
  public unblock(@CurrentUser('sub') userId: string, @Param('id') id: string): Promise<void> {
    return this.friends.unblock(userId, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Удалить друга' })
  public remove(@CurrentUser('sub') userId: string, @Param('id') id: string): Promise<void> {
    return this.friends.removeFriend(userId, id);
  }
}
