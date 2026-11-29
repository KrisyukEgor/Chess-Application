import { Module } from '@nestjs/common';

import { ADMIN_REPOSITORY, AdminService } from '@/admin/application';
import { PrismaAdminRepository } from '@/admin/infrastructure';
import { AdminController } from '@/admin/presentation';

@Module({
  controllers: [AdminController],
  providers: [
    AdminService,
    { provide: ADMIN_REPOSITORY, useClass: PrismaAdminRepository },
  ],
  exports: [AdminService],
})
export class AdminModule {}
