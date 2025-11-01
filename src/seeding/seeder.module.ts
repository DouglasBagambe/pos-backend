import { Module } from '@nestjs/common';
import { SeederService } from './seeder.service';
import { UsersModule } from 'src/modules/users/users.module';
import { TenantsModule } from 'src/modules/tenants/tenant.module';

@Module({
  imports: [TenantsModule, UsersModule],
  providers: [SeederService],
  exports: [SeederService],
})
export class SeederModule {
  constructor(private readonly seederService: SeederService) {}
  async onApplicationBootstrap() {
    if (process.env.SEED_DATABASE === 'true') {
      console.log('Seeding database...');
      await this.seederService.run();
    }
  }
}
