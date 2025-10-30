import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Permission } from '../entities/permissions.entity';
import { In, Repository } from 'typeorm';
import { PermissionEnum } from 'src/commons/shared/enums/permissions.enum';

@Injectable()
export class PermissionsService {
  constructor(
    @InjectRepository(Permission)
    private readonly permissionRepository: Repository<Permission>,
  ) {}

  async findByNames(names: string[]) {
    return this.permissionRepository.findBy({ name: In(names) });
  }

  async findOneByName(code: PermissionEnum) {
    return this.permissionRepository.findOne({ where: { code } });
  }

  async createMany(permissions: { name: PermissionEnum; description: string }[]) {
    const entities = this.permissionRepository.create(permissions);
    return this.permissionRepository.save(entities);
  }

  async createIfNotExists(permission:{
    code: PermissionEnum,
    name: string,
    description: string,
  }) {
    const exists = await this.findOneByName(permission.code);
    if (!exists) {
      return this.permissionRepository.save(this.permissionRepository.create(permission));
    }
    return exists;
  }

  async findByIdsOrCodes(identifiers: (number | PermissionEnum)[]): Promise<Permission[]> {
    if (!identifiers || !identifiers.length) return [];
    const permissions = await this.permissionRepository.find({
        where: [
          { id: In(identifiers) },
          { code: In(identifiers) },
        ],
      });

    return permissions;
  }

  async findAll(): Promise<Permission[]> {
    return await this.permissionRepository.find();
  }
}