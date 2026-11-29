import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Socket } from 'socket.io';

import { AccessPayload } from '@/auth/application';

export const CurrentUser = createParamDecorator(
  (data: keyof AccessPayload | undefined, ctx: ExecutionContext) => {
    if (ctx.getType() === 'ws') {
      const client = ctx.switchToWs().getClient<Socket>();
      const user = (client.data as { user?: AccessPayload })?.user;
      return data ? user?.[data] : user;
    }

    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AccessPayload | undefined;
    return data ? user?.[data] : user;
  },
);
