import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';

import { SessionService } from '@/auth/application';

@Injectable()
export class WsAuthGuard implements CanActivate {
  constructor(private readonly sessionService: SessionService) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<Socket>();

    const token =
      (client.handshake.auth?.token as string) ||
      (client.handshake.headers?.authorization?.replace('Bearer ', '') as string);

    if (!token) {
      throw new WsException('Missing authentication token for WebSocket');
    }

    try {
      const payload = await this.sessionService.verifyAccessToken(token);
      (client.data as unknown as { user: typeof payload }).user = payload;
      return true;
    } catch {
      throw new WsException('Unauthorized WebSocket connection');
    }
  }
}
