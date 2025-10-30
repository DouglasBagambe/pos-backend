// src/websocket/websocket.gateway.ts
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Auth } from 'typeorm';
import { AuthService } from 'src/modules/auth/services/auth.service';

interface AuthenticatedSocket extends Socket {
  userId?: number;
}

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class GeneralWebsocketGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server: Server;
  private logger = new Logger(GeneralWebsocketGateway.name);
  private userSockets = new Map<number, Set<string>>();

  afterInit(): void {
    this.logger.log('WebSocket initialized');
  }

  async handleConnection(client: AuthenticatedSocket) {
    const userId = parseInt(client.handshake.query.userId as string, 10);
    client.userId = userId;

    client.join(`user_${userId}`);
    this.logger.log(`User ${userId} connected: ${client.id}`);

    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId).add(client.id);
  }

  async handleDisconnect(client: AuthenticatedSocket) {
    const userId = client.userId;
    if (!userId) return;

    this.logger.log(`User ${userId} disconnected: ${client.id}`);
    const sockets = this.userSockets.get(userId);
    sockets?.delete(client.id);
    if (sockets?.size === 0) {
      this.userSockets.delete(userId);
    }
  }

  // Event listener via EventEmitter2
  @OnEvent('export.progress')
  handleExportProgress(event: any) {
    const room = `user_${event.userId}`;
    const payload = {
      jobId: event.jobId,
      progress: event.progress,
      timestamp: new Date().toISOString(),
    };

    this.logger.debug(
      `Broadcasting progress for user ${event.userId}: ${event.progress}`,
    );
    if (this.server) {
      this.server.to(room).emit('export_progress', payload);
    } else {
      this.logger.error('WebSocket server not ready');
    }
  }

  // alert notification to all clients
  @OnEvent('alert.notification')
  handleAlertNotification(event: any) {
    this.logger.debug(
      'Broadcasting alert notification',
      JSON.stringify(event, null, 2),
    );
    if (this.server) {
      this.server.emit('broadcast', event);
    } else {
      this.logger.error('WebSocket server not ready');
    }
  }
}
