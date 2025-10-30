import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from 'src/modules/users/services/users.service';
import { User } from 'src/modules/users/entities/user.entity';
import { Repository } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';

describe('UserService', () => {
  let service: UserService;
  let repository: jest.Mocked<Repository<User>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            // other methods you need to mock
          },
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
    repository = module.get(getRepositoryToken(User)) as jest.Mocked<Repository<User>>;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOneByEmailOrTelephone', () => {
    it('should return a user by email', async () => {
      const email = 'test@example.com';
      const user = new User();
      user.email = email;

      repository.findOne.mockResolvedValue(user);

      const result = await service.findAuthUser(email);
      expect(result).toEqual(user);
    });
  });
});
