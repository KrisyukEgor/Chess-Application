import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { Socket } from 'socket.io';

import { JwtPayload } from '@/auth/auth.types';

export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
    if (ctx.getType() === 'ws') {
      const client = ctx.switchToWs().getClient<Socket>();
      const user = (client.data as { user?: JwtPayload })?.user;
      return data ? user?.[data] : user;
    }

    const request = ctx.switchToHttp().getRequest();
    const user = request.user as JwtPayload | undefined;
    return data ? user?.[data] : user;
  },
);
