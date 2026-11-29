import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser, UseAuth } from '@/auth';
import { RoomService } from '@/room/application';
import { CreateRoomDto, JoinRoomDto } from '@/room/presentation/dto';
import { RoomPresenter } from '@/room/presentation/room.presenter';

@ApiTags('rooms')
@ApiBearerAuth()
@UseAuth()
@Controller('rooms')
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Post()
  @ApiOperation({ summary: 'Создать комнату' })
  public async createRoom(
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateRoomDto,
  ) {
    const room = await this.roomService.createRoom(userId, dto);
    return RoomPresenter.toDto(room);
  }

  @Get('code/:code')
  @ApiOperation({ summary: 'Найти комнату по коду' })
  public async getRoomByCode(@Param('code') code: string) {
    const room = await this.roomService.getRoomByCode(code);
    return RoomPresenter.toDto(room);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Состояние комнаты' })
  public async getRoom(@Param('id') id: string) {
    const room = await this.roomService.getRoom(id);
    return RoomPresenter.toDto(room);
  }

  @Post(':id/join')
  @ApiOperation({ summary: 'Сесть за стол (white/black/observer)' })
  public async joinRoom(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: JoinRoomDto,
  ) {
    const { room, gameId } = await this.roomService.joinRoom(id, userId, dto.role);
    return { room: RoomPresenter.toDto(room), gameId };
  }

  @Post(':id/leave')
  @ApiOperation({ summary: 'Покинуть комнату' })
  public async leaveRoom(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    const room = await this.roomService.leaveRoom(id, userId);
    return RoomPresenter.toDto(room);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Отменить комнату (создатель)' })
  public async cancelRoom(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    const room = await this.roomService.cancelRoom(id, userId);
    return RoomPresenter.toDto(room);
  }

  @Post(':id/rematch')
  @ApiOperation({ summary: 'Запросить рематч после завершённой партии' })
  public async requestRematch(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    const room = await this.roomService.requestRematch(id, userId);
    return RoomPresenter.toDto(room);
  }

  @Post(':id/rematch/accept')
  @ApiOperation({ summary: 'Принять рематч и создать новую партию' })
  public async acceptRematch(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    const { room, gameId } = await this.roomService.acceptRematch(id, userId);
    return { room: RoomPresenter.toDto(room), gameId };
  }
}
