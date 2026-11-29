import type { ProfileDto, UpdateProfileDto } from '@chess/shared';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { IProfileRepository, ProfileUser } from '@/profile/domain';

import { PROFILE_REPOSITORY } from './constants';

const USERNAME_PATTERN = /^[A-Za-z0-9_-]{3,20}$/;
const COUNTRY_PATTERN = /^[A-Z]{2}$/;

@Injectable()
export class ProfileService {
  constructor(
    @Inject(PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
  ) {}

  public async getPublic(userId: string): Promise<ProfileDto> {
    const user = await this.findUser(userId);
    if (user.role === 'admin' || user.blockedReason) {
      throw new NotFoundException('Profile not found');
    }
    return this.toDto(user);
  }

  public async getMine(userId: string): Promise<ProfileDto> {
    return this.toDto(await this.findUser(userId));
  }

  public async update(userId: string, input: UpdateProfileDto): Promise<ProfileDto> {
    await this.findUser(userId);
    const changes: {
      username?: string;
      usernameNormalized?: string;
      countryCode?: string | null;
    } = {};

    if (input.username !== undefined) {
      const username = input.username.trim();
      if (!USERNAME_PATTERN.test(username)) {
        throw new BadRequestException('Invalid username');
      }
      const normalized = username.toLowerCase();
      const owner = await this.profiles.findUsernameOwner(normalized);
      if (owner && owner.id !== userId) {
        throw new ConflictException('Username is already taken');
      }
      changes.username = username;
      changes.usernameNormalized = normalized;
    }

    if (input.countryCode !== undefined) {
      if (input.countryCode === null) {
        changes.countryCode = null;
      } else {
        const code = input.countryCode.trim().toUpperCase();
        if (!COUNTRY_PATTERN.test(code)) {
          throw new BadRequestException('Invalid country code');
        }
        if (!(await this.profiles.findCountry(code))) {
          throw new BadRequestException('Unknown country code');
        }
        changes.countryCode = code;
      }
    }

    const updated = await this.profiles.updateUser(userId, changes);
    return this.toDto(updated);
  }

  public async listCountries() {
    return this.profiles.listCountries();
  }

  private async findUser(userId: string): Promise<ProfileUser> {
    const user = await this.profiles.findUser(userId);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private async toDto(user: ProfileUser): Promise<ProfileDto> {
    const country = user.countryCode
      ? (await this.profiles.findCountry(user.countryCode)) ?? undefined
      : undefined;
    return {
      id: user.id,
      username: user.username,
      country,
      stats: await this.profiles.statsFor(user.id),
    };
  }
}
