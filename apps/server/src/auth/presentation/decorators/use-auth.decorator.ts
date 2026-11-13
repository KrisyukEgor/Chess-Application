import { applyDecorators, UseGuards } from '@nestjs/common';

import { HttpAuthGuard } from '@/auth/presentation/guards/http-auth.guard';
import { WsAuthGuard } from '@/auth/presentation/guards/ws-auth.guard';

export function UseAuth() {
  return applyDecorators(UseGuards(HttpAuthGuard));
}

export function UseWsAuth() {
  return applyDecorators(UseGuards(WsAuthGuard));
}
