import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

import type { AccessPayload } from '@/auth/application';

@Injectable()
export class AdminGuard implements CanActivate {
  public canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<{ user?: AccessPayload }>().user;
    if (user?.role !== 'admin') {
      throw new ForbiddenException('Administrator role required');
    }
    return true;
  }
}
