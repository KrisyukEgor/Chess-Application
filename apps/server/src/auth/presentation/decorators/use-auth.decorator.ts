import { applyDecorators, UseGuards } from '@nestjs/common';

import { HttpAuthGuard, WsAuthGuard } from '@/auth/presentation/guards';

export function UseAuth() {
  return applyDecorators(UseGuards(HttpAuthGuard));
}

export function UseWsAuth() {
  return applyDecorators(UseGuards(WsAuthGuard));
}
