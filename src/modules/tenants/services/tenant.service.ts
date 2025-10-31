import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateTenantDto, UpdateTenantDto, AddMemberDto } from '../dto/tenant.dto';
import { UserService } from '../../users/users.service';
import { Tenant } from '../entities/tenant.entity';
import { TenantMember } from '../entities/tenant-member.entity';
import { TenantMemberRole } from 'src/commons/shared/enums/users.enum';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    @InjectRepository(TenantMember)
    private readonly memberRepository: Repository<TenantMember>,
    private readonly userService: UserService,
  ) {}

  async findAll(page: number = 1, limit: number = 20): Promise<Tenant[]> {
    const skip = (page - 1) * limit;
    return this.tenantRepository.find({
      skip,
      take: limit,
      order: { createdAt: 'DESC' },
    });
  }

  async findUserTenants(
    userId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<Tenant[]> {
    const skip = (page - 1) * limit;

    const memberships = await this.memberRepository.find({
      where: { userId },
      relations: ['tenant'],
      skip,
      take: limit,
    });

    return memberships.map((m) => m.tenant);
  }

  async findOne(tenantId: string, userId: string, isSuperAdmin?: boolean): Promise<Tenant> {
    // If not super admin, check if user is a member of the tenant
    if (!isSuperAdmin) {
      await this.checkUserAccess(userId, tenantId);
    }
    const tenant = await this.tenantRepository.findOne({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    } 

    // Get member count
    const memberCount = await this.memberRepository.count({
      where: { tenantId },
    });

    return {
      ...tenant,
      memberCount,
    } as any;
  }

  async create(createTenantDto: CreateTenantDto, createdBy: string): Promise<Tenant> {
    // Validate tenant leader exists
    const tenantLeader = await this.userService.findById(createTenantDto.createdBy);

    if (!tenantLeader) {
      throw new BadRequestException('Tenant leader not found');
    }

    // Generate tenant ID from name (slug)
    const tenantId = createTenantDto.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    // Check if tenant ID already exists
    const existing = await this.tenantRepository.findOne({
      where: { id: tenantId },
    });

    if (existing) {
      throw new BadRequestException('Tenant with this name already exists');
    }

    const tenant = this.tenantRepository.create({
      id: tenantId,
      name: createTenantDto.name,
      description: createTenantDto.description,
      tags: createTenantDto.tags || [],
      createdBy,
    });

    const savedTenant = await this.tenantRepository.save(tenant);

    // Add tenant leader as member
    const tenantLeaderMember = this.memberRepository.create({
      tenantId: savedTenant.id,
      userId: createTenantDto.createdBy,
      role: TenantMemberRole.ADMIN,
      addedBy: createdBy,
    });

    await this.memberRepository.save(tenantLeaderMember);

    return savedTenant;
  }

  async update(
    tenantId: string,
    updateTenantDto: UpdateTenantDto,
    userId: string,
  ): Promise<Tenant> {
    const tenant = await this.findOne(tenantId, userId);

    // Check if user is tenant leader or super admin
    await this.checkTenantLeaderAccess(userId, tenantId);

    Object.assign(tenant, updateTenantDto);
    return this.tenantRepository.save(tenant);
  }

  async delete(tenantId: string, userId: string): Promise<void> {
    const tenant = await this.findOne(tenantId, userId);
    await this.tenantRepository.remove(tenant);
  }

  async getMembers(tenantId: string, userId: string): Promise<any[]> {
    await this.checkUserAccess(userId, tenantId);

    const members = await this.memberRepository.find({
      where: { tenantId },
      relations: ['user'],
      order: { addedAt: 'DESC' },
    });

    return members.map((member) => ({
      userId: member.userId,
      email: member.user.email,
      firstname: member.user.firstname,
      lastname: member.user.lastname,
      role: member.role,
      joinedAt: member.addedAt,
    }));
  }

  async addMember(
    tenantId: string,
    addMemberDto: AddMemberDto,
    addedBy: string,
  ): Promise<any> {
    await this.checkTenantLeaderAccess(addedBy, tenantId);

    // Check if user exists
    const user = await this.userService.findById(addMemberDto.user_id);

    if (!user) {
      throw new BadRequestException('User not found');
    }

    // Check if already a member
    const existing = await this.memberRepository.findOne({
      where: { tenantId, userId: addMemberDto.user_id },
    });

    if (existing) {
      throw new BadRequestException('User is already a tenant member');
    }

    const member = this.memberRepository.create({
      tenantId,
      userId: addMemberDto.user_id,
      role: addMemberDto.role || TenantMemberRole.MEMBER,
      addedBy,
    });

    const savedMember = await this.memberRepository.save(member);

    return {
      userId: savedMember.userId,
      email: user.email,
      firstname: user.firstname,
      lastname: user.lastname,
      role: savedMember.role,
      joinedAt: savedMember.addedAt,
    };
  }

  async removeMember(
    tenantId: string,
    memberId: string,
    removedBy: string,
  ): Promise<void> {
    await this.checkTenantLeaderAccess(removedBy, tenantId);

    const member = await this.memberRepository.findOne({
      where: { tenantId, userId: memberId },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    // Prevent removing the last tenant leader
    if (member.role === TenantMemberRole.ADMIN) {
      const leaderCount = await this.memberRepository.count({
        where: { tenantId, role: TenantMemberRole.ADMIN },
      });

      if (leaderCount === 1) {
        throw new BadRequestException('Cannot remove the last tenant leader');
      }
    }

    await this.memberRepository.remove(member);
  }

  // Helper methods
  private async checkUserAccess(userId: string, tenantId: string): Promise<void> {
    const membership = await this.memberRepository.findOne({
      where: { tenantId, userId },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this tenant');
    }
  }

  private async checkTenantLeaderAccess(
    userId: string,
    tenantId: string,
  ): Promise<void> {
    const membership = await this.memberRepository.findOne({
      where: { tenantId, userId },
    });

    if (!membership || membership.role !== TenantMemberRole.ADMIN) {
      throw new ForbiddenException('Tenant leader access required');
    }
  }

  async isTenantLeader(userId: string, tenantId: string): Promise<boolean> {
    const membership = await this.memberRepository.findOne({
      where: { tenantId, userId, role: TenantMemberRole.ADMIN },
    });
    return !!membership;
  }

  async isMember(userId: string, tenantId: string): Promise<boolean> {
    const membership = await this.memberRepository.findOne({
      where: { tenantId, userId },
    });
    return !!membership;
  }
}
