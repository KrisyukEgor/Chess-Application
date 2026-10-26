import { AuthService } from '@/auth/auth.service';
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';


@Injectable()
export class WsAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<Socket>();

    const token =
      (client.handshake.auth?.token as string) ||
      (client.handshake.headers?.authorization?.replace('Bearer ', '') as string);

    if (!token) {
      throw new WsException('Missing authentication token for WebSocket');
    }

    try {
      const payload = await this.authService.verifyAccessToken(token);
      (client.data as unknown as { user: typeof payload }).user = payload;
      return true;
    } catch {
      throw new WsException('Unauthorized WebSocket connection');
    }
  }
}
