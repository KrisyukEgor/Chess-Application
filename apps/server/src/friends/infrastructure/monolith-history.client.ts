import type { GameHistoryItemDto } from '@chess/shared';
import { Injectable } from '@nestjs/common';

import type { IHistoryClient } from '@/friends/application';
import { HistoryPresenter,HistoryService } from '@/history';

@Injectable()
export class MonolithHistoryClient implements IHistoryClient {
  constructor(private readonly history: HistoryService) {}

  public async listWithOpponent(
    viewerId: string,
    opponentId: string,
  ): Promise<GameHistoryItemDto[]> {
    const page = await this.history.list(viewerId, {
      page: 1,
      limit: 20,
      opponentId,
    });
    return page.records.map((record) => HistoryPresenter.toItem(record, viewerId));
  }
}
