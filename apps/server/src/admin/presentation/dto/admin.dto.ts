import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

export class AdminReasonDto {
  @ApiProperty()
  @IsString()
  @MaxLength(500)
  reason!: string;
}

export class AdminUserQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsIn(['true', 'false'])
  blocked?: string;
}

export class AdminPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

@ValidatorConstraint({ name: 'adminStatsPeriod', async: false })
class AdminStatsPeriodConstraint implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const query = args.object as AdminStatsQueryDto;
    if (query.from === undefined && query.to === undefined) {
      return query.days === undefined || [7, 30, 90].includes(query.days);
    }
    if (query.days !== undefined || !query.from || !query.to) {
      return false;
    }
    return Date.parse(query.from) <= Date.parse(query.to);
  }

  defaultMessage(): string {
    return 'Укажите days (7, 30 или 90) либо обе даты from и to в формате ISO';
  }
}

export class AdminStatsQueryDto {
  @ApiPropertyOptional({ enum: [7, 30, 90], default: 7 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([7, 30, 90])
  days?: number;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601()
  @Validate(AdminStatsPeriodConstraint)
  from?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class AdminSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50)
  maxObservers?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(240)
  roomTtlMinutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(30)
  @Max(365)
  notificationRetentionDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(1000)
  mailDailyLimit?: number;
}
