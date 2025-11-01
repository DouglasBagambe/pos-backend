import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { Tenant } from '../entities/tenant.entity';
import {
  CreateTenantDto,
  UpdateTenantDto,
  SuspendTenantDto,
  FilterTenantDto,
} from '../dto/tenant.dto';
import { TenantStatus } from 'src/commons/shared/enums/tenants.enums';
import { TenantStatisticsResponseDto } from '../dto/responses/tenant-responses.dto';

@Injectable()
export class TenantService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
  ) {}

  /**
   * Create a new tenant
   */
  async create(
    createTenantDto: CreateTenantDto,
    createdBy: string,
  ): Promise<Tenant> {
    // Check if domain is already taken
    if (createTenantDto.domain) {
      const existingTenant = await this.tenantRepository.findOne({
        where: { domain: createTenantDto.domain },
      });

      if (existingTenant) {
        throw new ConflictException(
          `Domain '${createTenantDto.domain}' is already taken`,
        );
      }
    }

    const tenant = this.tenantRepository.create({
      ...createTenantDto,
      createdBy,
      status: TenantStatus.PENDING,
    });

    return await this.tenantRepository.save(tenant);
  }

  /**
   * Find tenant by ID
   */
  async findById(id: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { id },
      relations: ['members', 'members.user', 'members.roles'],
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID '${id}' not found`);
    }

    return tenant;
  }

  /**
   * Find tenant by domain
   */
  async findByDomain(domain: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { domain },
      relations: ['members'],
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with domain '${domain}' not found`);
    }

    return tenant;
  }

  /**
   * Find all tenants with filters and pagination
   */
  async findAll(filterDto: FilterTenantDto) {
    const { status, type, search, isVerified, industry, page, limit } =
      filterDto;

    const where: FindOptionsWhere<Tenant> = {};

    if (status) {
      where.status = status;
    }

    if (type) {
      where.type = type;
    }

    if (isVerified !== undefined) {
      where.isVerified = isVerified;
    }

    if (industry) {
      where.industry = industry;
    }

    const queryBuilder = this.tenantRepository.createQueryBuilder('tenant');

    // Apply where conditions
    Object.entries(where).forEach(([key, value]) => {
      queryBuilder.andWhere(`tenant.${key} = :${key}`, { [key]: value });
    });

    // Search across multiple fields
    if (search) {
      queryBuilder.andWhere(
        '(tenant.name ILIKE :search OR tenant.registeredName ILIKE :search OR tenant.domain ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    // Pagination
    const skip = (page - 1) * limit;
    queryBuilder.skip(skip).take(limit);

    // Add sorting
    queryBuilder.orderBy('tenant.createdAt', 'DESC');

    const [tenants, total] = await queryBuilder.getManyAndCount();

    return {
      data: tenants,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Update tenant
   */
  async update(
    id: string,
    updateTenantDto: UpdateTenantDto,
    updatedBy: string,
  ): Promise<Tenant> {
    const tenant = await this.findById(id);

    // Check domain uniqueness if being updated
    if (updateTenantDto.domain && updateTenantDto.domain !== tenant.domain) {
      const existingTenant = await this.tenantRepository.findOne({
        where: { domain: updateTenantDto.domain },
      });

      if (existingTenant) {
        throw new ConflictException(
          `Domain '${updateTenantDto.domain}' is already taken`,
        );
      }
    }

    Object.assign(tenant, updateTenantDto);
    tenant.updatedBy = updatedBy;

    return await this.tenantRepository.save(tenant);
  }

  /**
   * Activate tenant
   */
  async activate(id: string, activatedBy: string): Promise<Tenant> {
    const tenant = await this.findById(id);

    if (tenant.status === TenantStatus.ACTIVE) {
      throw new BadRequestException('Tenant is already active');
    }

    tenant.status = TenantStatus.ACTIVE;
    tenant.suspendedAt = null;
    tenant.suspendedBy = null;
    tenant.suspensionReason = null;
    tenant.updatedBy = activatedBy;

    return await this.tenantRepository.save(tenant);
  }

  /**
   * Suspend tenant
   */
  async suspend(
    id: string,
    suspendDto: SuspendTenantDto,
    suspendedBy: string,
  ): Promise<Tenant> {
    const tenant = await this.findById(id);

    if (tenant.status === TenantStatus.SUSPENDED) {
      throw new BadRequestException('Tenant is already suspended');
    }

    tenant.status = TenantStatus.SUSPENDED;
    tenant.suspendedAt = new Date();
    tenant.suspendedBy = suspendedBy;
    tenant.suspensionReason = suspendDto.reason;
    tenant.updatedBy = suspendedBy;

    return await this.tenantRepository.save(tenant);
  }

  /**
   * Verify tenant
   */
  async verify(id: string, verifiedBy: string): Promise<Tenant> {
    const tenant = await this.findById(id);

    if (tenant.isVerified) {
      throw new BadRequestException('Tenant is already verified');
    }

    tenant.isVerified = true;
    tenant.updatedBy = verifiedBy;

    return await this.tenantRepository.save(tenant);
  }

  /**
   * Soft delete tenant
   */
  async softDelete(id: string, deletedBy: string): Promise<void> {
    const tenant = await this.findById(id);

    tenant.softDelete();
    tenant.updatedBy = deletedBy;

    await this.tenantRepository.save(tenant);
  }

  /**
   * Check if user can be added to tenant (capacity check)
   */
  async canAddUser(tenantId: string): Promise<boolean> {
    const tenant = await this.findById(tenantId);

    return tenant.currentUsers < tenant.maxUsers;
  }

  /**
   * Increment current user count
   */
  async incrementUserCount(tenantId: string): Promise<void> {
    await this.tenantRepository.increment({ id: tenantId }, 'currentUsers', 1);
  }

  /**
   * Decrement current user count
   */
  async decrementUserCount(tenantId: string): Promise<void> {
    await this.tenantRepository.decrement({ id: tenantId }, 'currentUsers', 1);
  }

  /**
   * Get tenant statistics
   */
  async getStatistics(tenantId: string): Promise<TenantStatisticsResponseDto> {
    const tenant = await this.findById(tenantId);

    return {
      totalMembers: tenant.currentUsers,
      maxMembers: tenant.maxUsers,
      utilization: (tenant.currentUsers / tenant.maxUsers) * 100,
      status: tenant.status,
      isVerified: tenant.isVerified,
      createdAt: tenant.createdAt,
    };
  }
}
