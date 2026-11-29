import type { CountryDto, ProfileDto } from '@chess/shared';
import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser, UseAuth } from '@/auth';
import { ProfileService } from '@/profile/application';

import { UpdateProfileDto } from './dto';

@ApiTags('profile')
@Controller()
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get('countries')
  @ApiOperation({ summary: 'Справочник стран ISO 3166-1' })
  public countries(): Promise<CountryDto[]> {
    return this.profiles.listCountries();
  }

  @Get('profiles/:id')
  @ApiOperation({ summary: 'Публичный профиль без рейтинга' })
  public publicProfile(@Param('id') id: string): Promise<ProfileDto> {
    return this.profiles.getPublic(id);
  }

  @Get('profile/me')
  @ApiBearerAuth()
  @UseAuth()
  @ApiOperation({ summary: 'Свой профиль' })
  public mine(@CurrentUser('sub') userId: string): Promise<ProfileDto> {
    return this.profiles.getMine(userId);
  }

  @Patch('profile/me')
  @ApiBearerAuth()
  @UseAuth()
  @ApiOperation({ summary: 'Изменить имя и страну' })
  public update(
    @CurrentUser('sub') userId: string,
    @Body() body: UpdateProfileDto,
  ): Promise<ProfileDto> {
    return this.profiles.update(userId, body);
  }
}
