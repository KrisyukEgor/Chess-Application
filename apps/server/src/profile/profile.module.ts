import { Module } from '@nestjs/common';

import { PROFILE_REPOSITORY, ProfileService } from '@/profile/application';
import { PrismaProfileRepository } from '@/profile/infrastructure';
import { ProfileController } from '@/profile/presentation';

@Module({
  controllers: [ProfileController],
  providers: [
    ProfileService,
    { provide: PROFILE_REPOSITORY, useClass: PrismaProfileRepository },
  ],
  exports: [ProfileService],
})
export class ProfileModule {}
