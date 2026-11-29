import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { ChessMoveInputDto } from './game-ws.dto';

describe('ChessMoveInputDto', () => {
  it('rejects squares outside the chessboard', async () => {
    const dto = plainToInstance(ChessMoveInputDto, { from: 'z9', to: 'a1' });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('accepts squares inside the chessboard', async () => {
    const dto = plainToInstance(ChessMoveInputDto, { from: 'e2', to: 'e4' });

    expect(await validate(dto)).toHaveLength(0);
  });
});
