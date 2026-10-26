import { HttpAuthGuard } from '@/auth/presentation/guards/http-auth.guard';
import { WsAuthGuard } from '@/auth/presentation/guards/ws-auth.guard';
import { UseGuards, applyDecorators } from '@nestjs/common';


export function UseAuth() {
  return applyDecorators(UseGuards(HttpAuthGuard));
}

export function UseWsAuth() {
  return applyDecorators(UseGuards(WsAuthGuard));
}
