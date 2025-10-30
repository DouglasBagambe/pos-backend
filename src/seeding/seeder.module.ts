import { Module, OnModuleInit } from '@nestjs/common';
import { AuthModule } from 'src/modules/auth/auth.module';
import { SeedService } from './seeder.service';
import { UsersModule } from 'src/modules/users/users.module';

@Module({
  imports: [AuthModule, UsersModule],
  providers: [SeedService],
  exports: [SeedService],
})
export class SeederModule implements OnModuleInit {
  constructor(private readonly seederService: SeedService) {}
  async onModuleInit() {
    if (process.env.SEED_DATABASE === 'true') {
      console.log('Seeding database...');
      await this.seederService.seedAll();
    }
  }
}
