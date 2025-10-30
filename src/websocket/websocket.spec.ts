import { Test, TestingModule } from '@nestjs/testing';
import { GeneralWebsocketGateway } from './websocket.gateway';
import { AuthService } from '../modules/auth/services/auth.service';
import { ConfigService } from '@nestjs/config';

describe('GeneralWebsocketGateway', () => {
  let gateway: GeneralWebsocketGateway;
  let authService: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GeneralWebsocketGateway,
        {
          provide: AuthService,
          useValue: {
            verifyToken: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: any) => {
              const config = {
                WEBSOCKET_PORT: 8089,
                ALLOWED_ORIGINS: 'http://localhost:3000',
                MAX_WEBSOCKET_CONNECTIONS: 1000,
              };
              return config[key] || defaultValue;
            }),
          },
        },
      ],
    }).compile();

    gateway = module.get<GeneralWebsocketGateway>(GeneralWebsocketGateway);
    authService = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  it('should authenticate client with valid token', async () => {
    const mockPayload = { sub: 1, email: 'test@example.com', roles: ['user'] };
    jest.spyOn(authService, 'verifyToken').mockResolvedValue(mockPayload);

    const mockSocket = {
      id: 'test-socket-id',
      handshake: {
        headers: { authorization: 'Bearer valid-token' },
      },
      join: jest.fn(),
      emit: jest.fn(),
    } as any;

    await gateway.handleConnection(mockSocket);

    expect(authService.verifyToken).toHaveBeenCalledWith('valid-token');
    expect(mockSocket.userId).toBe(1);
    expect(mockSocket.userEmail).toBe('test@example.com');
  });
});
