import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: ['http://localhost:5173', 'https://genomeclarity.web.app'],
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  },
})
export class GeneralWebsocketGateway {
  @WebSocketServer() server: Server;

  private logger: Logger = new Logger('WebsocketGateway');

  afterInit() {
    this.logger.log('WebSocket server initialized');
  }

  handleConnection(client: Socket) {
    const user = (client.handshake.query.user as string) || '';
    if (user) client.join(user);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  sendEvent(data: any) {
    this.server.emit('message', data);
    this.logger.log('Event sent to all clients:');
  }

  @SubscribeMessage('message')
  handleMessage(
    @MessageBody() data: string,
    @ConnectedSocket() client: Socket,
  ): string {
    try {
      this.logger.log(`Message received from ${client.id}: ${data}`);
      return 'Message received';
    } catch (error) {
      this.logger.error(
        `Error processing message from ${client.id}: ${error.message}`,
      );
      client.emit('error', { message: 'Failed to process message' });
      return 'Error processing message';
    }
  }

  sendMessageToClient(clientId: string, message: string) {
    const client = this.server.sockets.sockets.get(clientId);
    if (client) {
      client.emit('messageToClient', message);
      this.logger.log(`Message sent to client ${clientId}: ${message}`);
    } else {
      this.logger.warn(`Client with ID ${clientId} not found`);
    }
  }

  emitToUser(user: string, event: string, payload: any) {
    this.server.to(user).emit(event, payload);
  }
}
