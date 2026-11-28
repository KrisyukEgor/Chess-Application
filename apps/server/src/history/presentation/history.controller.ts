import type { GameHistoryPageDto, GameImportResultDto } from '@chess/shared';
import { Body, Controller, Get, Header, Param, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser, UseAuth } from '@/auth';
import { HistoryFilters,HistoryService } from '@/history/application';

import { HistoryQueryDto, ImportPgnDto } from './dto';
import { HistoryPresenter } from './history.presenter';

@ApiTags('history')
@ApiBearerAuth()
@UseAuth()
@Controller('games')
export class HistoryController {
  constructor(private readonly history: HistoryService) {}

  private filters(query: HistoryQueryDto): HistoryFilters {
    return {
      page: query.page ?? 1,
      limit: 20,
      result: query.result,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
      color: query.color,
      opponentId: query.opponent,
      category: query.category,
      rated: query.rated === undefined ? undefined : query.rated === 'true',
    };
  }

  @Get()
  @ApiOperation({ summary: 'Список своих партий, 20 на страницу' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'result', required: false, enum: ['win', 'loss', 'draw'] })
  @ApiQuery({ name: 'category', required: false, enum: ['bullet', 'blitz', 'rapid'] })
  @ApiQuery({ name: 'color', required: false, enum: ['w', 'b'] })
  @ApiOkResponse({ description: 'Страница истории партий' })
  public async list(
    @CurrentUser('sub') userId: string,
    @Query() query: HistoryQueryDto,
  ): Promise<GameHistoryPageDto> {
    const page = await this.history.list(userId, this.filters(query));

    return {
      items: page.records.map((record) => HistoryPresenter.toItem(record, userId)),
      total: page.total,
      page: page.page,
      pages: page.pages,
      limit: page.limit,
    };
  }

  @Get('export')
  @ApiOperation({ summary: 'Экспорт всех партий по фильтру в один PGN' })
  @ApiProduces('text/plain')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  public exportAll(
    @CurrentUser('sub') userId: string,
    @Query() query: HistoryQueryDto,
  ): Promise<string> {
    return this.history.exportAllPgn(userId, this.filters(query));
  }

  @Post('import')
  @ApiOperation({ summary: 'Импорт PGN из текста: до 5 МБ и 100 партий' })
  @ApiBadRequestResponse({ description: 'Нарушен лимит или неверный PGN' })
  @ApiOkResponse({ description: 'Число принятых партий и ошибки по партиям' })
  public import(
    @CurrentUser('sub') userId: string,
    @Body() body: ImportPgnDto,
  ): Promise<GameImportResultDto> {
    return this.history.importPgn(userId, body.pgn);
  }

  @Get(':id/pgn')
  @ApiOperation({ summary: 'Экспорт одной партии в PGN' })
  @ApiProduces('text/plain')
  @ApiNotFoundResponse({ description: 'Партия не найдена или не доступна' })
  @ApiBadRequestResponse({ description: 'Отменённая партия не экспортируется' })
  @Header('Content-Type', 'text/plain; charset=utf-8')
  public exportPgn(@CurrentUser('sub') userId: string, @Param('id') id: string): Promise<string> {
    return this.history.exportPgn(userId, id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Полный просмотр партии с ходами и часами' })
  @ApiNotFoundResponse({ description: 'Партия не найдена или не доступна' })
  public async detail(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    const record = await this.history.detail(userId, id);
    return HistoryPresenter.toDetail(record, userId);
  }
}
