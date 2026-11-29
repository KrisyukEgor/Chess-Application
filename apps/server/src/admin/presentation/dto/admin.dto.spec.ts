import 'reflect-metadata';

jest.mock('@nestjs/swagger', () => ({
  ApiProperty: () => () => undefined,
  ApiPropertyOptional: () => () => undefined,
}));

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { AdminStatsQueryDto } from './admin.dto';

async function errorsOf(input: Record<string, unknown>): Promise<number> {
  const dto = plainToInstance(AdminStatsQueryDto, input);
  return (await validate(dto)).length;
}

describe('AdminStatsQueryDto', () => {
  it('пропускает days из списка и пару ISO-дат', async () => {
    expect(await errorsOf({ days: '7' })).toBe(0);
    expect(
      await errorsOf({ from: '2026-11-01T00:00:00.000Z', to: '2026-11-29T00:00:00.000Z' }),
    ).toBe(0);
  });

  it('отклоняет неверный days, одну дату и неверный порядок', async () => {
    expect(await errorsOf({ days: '14' })).toBeGreaterThan(0);
    expect(await errorsOf({ from: '2026-11-01T00:00:00.000Z' })).toBeGreaterThan(0);
    expect(
      await errorsOf({ from: '2026-11-29T00:00:00.000Z', to: '2026-11-01T00:00:00.000Z' }),
    ).toBeGreaterThan(0);
    expect(
      await errorsOf({ days: '7', from: '2026-11-01T00:00:00.000Z', to: '2026-11-29T00:00:00.000Z' }),
    ).toBeGreaterThan(0);
  });
});
