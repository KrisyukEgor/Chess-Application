import { Body, Controller, Get, Param, Post } from '@nestjs/common';

import { RoomService } from '@/room/application';
import { CreateRoomDto, JoinRoomDto } from '@/room/presentation/dto';
import { RoomPresenter } from '@/room/presentation/room.presenter';

@Controller('rooms')
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Get()
  public async getWaitingRooms() {
    const rooms = await this.roomService.getWaitingRooms();
    return rooms.map((room) => RoomPresenter.toDto(room));
  }

  @Post()
  public async createRoom(@Body() dto: CreateRoomDto) {
    const room = await this.roomService.createRoom(dto.hostId, dto.name);
    return RoomPresenter.toDto(room);
  }

  @Get(':id')
  public async getRoom(@Param('id') id: string) {
    const room = await this.roomService.getRoom(id);
    return RoomPresenter.toDto(room);
  }

  @Post(':id/join')
  public async joinRoom(@Param('id') id: string, @Body() dto: JoinRoomDto) {
    const room = await this.roomService.joinRoom(id, dto.userId);
    return RoomPresenter.toDto(room);
  }

  @Post(':id/leave')
  public async leaveRoom(@Param('id') id: string, @Body() dto: JoinRoomDto) {
    const room = await this.roomService.leaveRoom(id, dto.userId);
    return RoomPresenter.toDto(room);
  }

  @Post(':id/start')
  public async startGame(@Param('id') id: string, @Body() dto: JoinRoomDto) {
    const { room, gameId } = await this.roomService.startGame(id, dto.userId);
    return {
      room: RoomPresenter.toDto(room),
      gameId,
    };
  }
}

