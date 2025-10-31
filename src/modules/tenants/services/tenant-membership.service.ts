import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { UserService } from "../../users/users.service";
import { AuditService } from "../../audit/audit.service";
import {
  TenantMemberRole,
  UserRole,
  UserStatus,
} from "src/commons/shared/enums/users.enum";
import { AuditActionEnum } from "src/commons/shared/enums/audit.enums";
import { TenantMember } from "../entities/tenant-member.entity";
import { Tenant } from "../entities/tenant.entity";
import { EmailService } from "src/notifications/email.service";
import { User } from "src/modules/users/entities/user.entity";

@Injectable()
export class TenantMembershipService {
  constructor(
    @InjectRepository(TenantMember)
    private readonly tenantMemberRepository: Repository<TenantMember>,
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    private readonly userService: UserService,
    private readonly emailService: EmailService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Check if user is a tenant admin or owner
   */
  async isTenantAdmin(userId: string, tenantId: string): Promise<boolean> {
    const membership = await this.tenantMemberRepository.findOne({
      where: {
        userId,
        tenantId,
      },
    });

    return (
      membership &&
      (membership.role === TenantMemberRole.ADMIN ||
        membership.role === TenantMemberRole.OWNER)
    );
  }

  /**
   * Check if user is tenant owner
   */
  async isTenantOwner(userId: string, tenantId: string): Promise<boolean> {
    const membership = await this.tenantMemberRepository.findOne({
      where: {
        userId,
        tenantId,
      },
    });

    return membership && membership.role === TenantMemberRole.OWNER;
  }

  /**
   * Check if user is a member of the tenant
   */
  async isTenantMember(userId: string, tenantId: string): Promise<boolean> {
    const membership = await this.tenantMemberRepository.findOne({
      where: {
        userId,
        tenantId,
      },
    });

    return !!membership;
  }

  /**
   * Get user's membership in a tenant
   */
  async getMembership(
    userId: string,
    tenantId: string,
  ): Promise<TenantMember | null> {
    return this.tenantMemberRepository.findOne({
      where: { userId, tenantId },
      relations: ["user", "tenant", "addedByUser"],
    });
  }

  /**
   * Get all tenants a user belongs to
   */
  async getUserTenants(userId: string): Promise<TenantMember[]> {
    return this.tenantMemberRepository.find({
      where: { userId },
      relations: ["tenant"],
      order: { addedAt: "DESC" },
    });
  }

  /**
   * Get all members of a tenant
   */
  async getTenantMembers(
    tenantId: string,
    filters?: {
      role?: TenantMemberRole;
      includeInactive?: boolean;
    },
  ): Promise<TenantMember[]> {
    const query = this.tenantMemberRepository
      .createQueryBuilder("tm")
      .leftJoinAndSelect("tm.user", "user")
      .leftJoinAndSelect("tm.addedByUser", "addedByUser")
      .where("tm.tenantId = :tenantId", { tenantId });

    if (filters?.role) {
      query.andWhere("tm.role = :role", { role: filters.role });
    }

    if (!filters?.includeInactive) {
      query.andWhere("user.status IN (:...statuses)", {
        statuses: [UserStatus.ACTIVE, UserStatus.APPROVED],
      });
    }

    return query.orderBy("tm.addedAt", "DESC").getMany();
  }

  /**
   * Get tenant admins
   */
  async getTenantAdmins(tenantId: string): Promise<TenantMember[]> {
    return this.tenantMemberRepository.find({
      where: {
        tenantId,
        role: TenantMemberRole.ADMIN,
      },
      relations: ["user"],
    });
  }

  /**
   * Get tenant owner
   */
  async getTenantOwner(tenantId: string): Promise<TenantMember | null> {
    return this.tenantMemberRepository.findOne({
      where: {
        tenantId,
        role: TenantMemberRole.OWNER,
      },
      relations: ["user"],
    });
  }

  /**
   * Count tenant members by role
   */
  async countMembersByRole(tenantId: string): Promise<{
    total: number;
    owners: number;
    admins: number;
    members: number;
    viewers: number;
  }> {
    const members = await this.tenantMemberRepository.find({
      where: { tenantId },
    });

    return {
      total: members.length,
      owners: members.filter((m) => m.role === TenantMemberRole.OWNER).length,
      admins: members.filter((m) => m.role === TenantMemberRole.ADMIN).length,
      members: members.filter((m) => m.role === TenantMemberRole.MEMBER).length,
      viewers: members.filter((m) => m.role === TenantMemberRole.VIEWER).length,
    };
  }

  /**
   * Add a new member to a tenant
   */
  async addTenantMember(
    tenantId: string,
    userEmail: string,
    role: TenantMemberRole,
    addedBy: string,
  ): Promise<TenantMember> {
    // Verify the person adding is a tenant admin
    const isAdmin = await this.isTenantAdmin(addedBy, tenantId);
    if (!isAdmin) {
      throw new ForbiddenException(
        "Only tenant administrators can add members",
      );
    }

    // Check if tenant exists
    const tenant = await this.tenantRepository.findOne({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new NotFoundException("Tenant not found");
    }

    // Find or create user
    let user = await this.userService.findByEmail(userEmail);

    if (!user) {
      // Create user with pending status
      user = await this.userService.createUser({
        email: userEmail,
        firstname: userEmail.split("@")[0].split(".")[0] || "",
        lastname: userEmail.split("@")[0].split(".")[1] || "",
        authProvider: userEmail.endsWith("@mtn.com") ? "mtn-ad" : "local",
        createdBy: addedBy,
        role: UserRole.GENERAL_USER,
      });

      // Send user created email
      const addedByUser = await this.userService.findById(addedBy);
      await this.emailService.sendUserCreatedEmail(
        user,
        addedByUser.getFullName(),
      );
    }

    // Check if user is already a member
    const existingMembership = await this.tenantMemberRepository.findOne({
      where: { tenantId, userId: user.id },
    });

    if (existingMembership) {
      throw new ConflictException("User is already a member of this tenant");
    }

    // Prevent adding multiple owners
    if (role === TenantMemberRole.OWNER) {
      const existingOwner = await this.getTenantOwner(tenantId);
      if (existingOwner) {
        throw new BadRequestException("Tenant already has an owner");
      }
    }

    // Create membership
    const membership = this.tenantMemberRepository.create({
      tenantId,
      userId: user.id,
      role,
      addedBy,
    });

    await this.tenantMemberRepository.save(membership);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: addedBy,
      action: AuditActionEnum.MEMBER_ADDED_TO_TENANT,
      success: true,
      reason: `Added ${userEmail} to tenant ${tenant.name} as ${role}`,
      ipAddress: "system",
    });

    // Send notification to new member if they're already active
    if (user.status === UserStatus.ACTIVE) {
      // TODO: Send tenant invitation email
    }

    return this.tenantMemberRepository.findOne({
      where: { tenantId, userId: user.id },
      relations: ["user", "tenant", "addedByUser"],
    });
  }

  /**
   * Update member role
   */
  async updateMemberRole(
    tenantId: string,
    userId: string,
    newRole: TenantMemberRole,
    updatedBy: string,
  ): Promise<TenantMember> {
    // Verify the person updating is a tenant admin
    const isAdmin = await this.isTenantAdmin(updatedBy, tenantId);
    if (!isAdmin) {
      throw new ForbiddenException(
        "Only tenant administrators can update member roles",
      );
    }

    const membership = await this.tenantMemberRepository.findOne({
      where: { tenantId, userId },
      relations: ["user", "tenant"],
    });

    if (!membership) {
      throw new NotFoundException("Tenant membership not found");
    }

    // Prevent changing owner role (must transfer ownership instead)
    if (membership.role === TenantMemberRole.OWNER) {
      throw new BadRequestException(
        "Cannot change owner role. Use transfer ownership instead.",
      );
    }

    // Prevent setting new owner (must transfer ownership instead)
    if (newRole === TenantMemberRole.OWNER) {
      throw new BadRequestException(
        "Cannot set owner role. Use transfer ownership instead.",
      );
    }

    // Prevent removing the last admin
    if (
      membership.role === TenantMemberRole.ADMIN &&
      newRole !== TenantMemberRole.ADMIN
    ) {
      const adminCount = await this.tenantMemberRepository.count({
        where: { tenantId, role: TenantMemberRole.ADMIN },
      });

      const ownerCount = await this.tenantMemberRepository.count({
        where: { tenantId, role: TenantMemberRole.OWNER },
      });

      if (adminCount + ownerCount <= 1) {
        throw new BadRequestException(
          "Cannot remove the last administrator from the tenant",
        );
      }
    }

    const oldRole = membership.role;
    membership.role = newRole;

    const updated = await this.tenantMemberRepository.save(membership);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: updatedBy,
      action: AuditActionEnum.ROLE_CHANGE,
      success: true,
      reason: `Changed ${membership.user.email} role from ${oldRole} to ${newRole} in tenant ${membership.tenant.name}`,
      ipAddress: "system",
    });

    // Send notification
    await this.emailService.sendTenantRoleChangedEmail(
      membership.user,
      membership.tenant,
      oldRole,
      newRole,
    );

    return this.tenantMemberRepository.findOne({
      where: { tenantId, userId },
      relations: ["user", "tenant", "addedByUser"],
    });
  }

  /**
   * Transfer tenant ownership
   */
  async transferOwnership(
    tenantId: string,
    newOwnerId: string,
    currentOwnerId: string,
  ): Promise<{ oldOwner: TenantMember; newOwner: TenantMember }> {
    // Verify current user is the owner
    const isOwner = await this.isTenantOwner(currentOwnerId, tenantId);
    if (!isOwner) {
      throw new ForbiddenException(
        "Only the tenant owner can transfer ownership",
      );
    }

    // Get current owner membership
    const currentOwnerMembership = await this.tenantMemberRepository.findOne({
      where: { tenantId, userId: currentOwnerId },
      relations: ["user", "tenant"],
    });

    // Get new owner membership
    const newOwnerMembership = await this.tenantMemberRepository.findOne({
      where: { tenantId, userId: newOwnerId },
      relations: ["user", "tenant"],
    });

    if (!newOwnerMembership) {
      throw new NotFoundException("New owner is not a member of this tenant");
    }

    // Update roles
    currentOwnerMembership.role = TenantMemberRole.ADMIN;
    newOwnerMembership.role = TenantMemberRole.OWNER;

    await this.tenantMemberRepository.save([
      currentOwnerMembership,
      newOwnerMembership,
    ]);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: currentOwnerId,
      action: AuditActionEnum.OWNERSHIP_TRANSFERRED,
      success: true,
      reason: `Transferred ownership of ${currentOwnerMembership.tenant.name} to ${newOwnerMembership.user.email}`,
      ipAddress: "system",
    });

    // Send notifications
    await this.emailService.sendOwnershipTransferredEmail(
      newOwnerMembership.user,
      currentOwnerMembership.user,
      currentOwnerMembership.tenant,
    );

    return {
      oldOwner: currentOwnerMembership,
      newOwner: newOwnerMembership,
    };
  }

  /**
   * Remove a member from a tenant
   */
  async removeMember(
    tenantId: string,
    userId: string,
    removedBy: string,
  ): Promise<void> {
    // Verify the person removing is a tenant admin
    const isAdmin = await this.isTenantAdmin(removedBy, tenantId);
    if (!isAdmin) {
      throw new ForbiddenException(
        "Only tenant administrators can remove members",
      );
    }

    const membership = await this.tenantMemberRepository.findOne({
      where: { tenantId, userId },
      relations: ["user", "tenant"],
    });

    if (!membership) {
      throw new NotFoundException("Tenant membership not found");
    }

    // Prevent removing the owner
    if (membership.role === TenantMemberRole.OWNER) {
      throw new BadRequestException(
        "Cannot remove tenant owner. Transfer ownership first.",
      );
    }

    // Prevent removing the last admin
    if (membership.role === TenantMemberRole.ADMIN) {
      const adminCount = await this.tenantMemberRepository.count({
        where: { tenantId, role: TenantMemberRole.ADMIN },
      });

      const ownerCount = await this.tenantMemberRepository.count({
        where: { tenantId, role: TenantMemberRole.OWNER },
      });

      if (adminCount + ownerCount <= 1) {
        throw new BadRequestException(
          "Cannot remove the last administrator from the tenant",
        );
      }
    }

    await this.tenantMemberRepository.remove(membership);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: removedBy,
      action: AuditActionEnum.MEMBER_REMOVED_FROM_TENANT,
      success: true,
      reason: `Removed ${membership.user.email} from tenant ${membership.tenant.name}`,
      ipAddress: "system",
    });

    // Send notification
    await this.emailService.sendRemovedFromTenantEmail(
      membership.user,
      membership.tenant,
    );
  }

  /**
   * Leave a tenant (self-removal)
   */
  async leaveTenant(tenantId: string, userId: string): Promise<void> {
    const membership = await this.tenantMemberRepository.findOne({
      where: { tenantId, userId },
      relations: ["tenant"],
    });

    if (!membership) {
      throw new NotFoundException("You are not a member of this tenant");
    }

    // Prevent owner from leaving without transferring ownership
    if (membership.role === TenantMemberRole.OWNER) {
      throw new BadRequestException(
        "Tenant owner cannot leave. Transfer ownership first.",
      );
    }

    // Warn if last admin is leaving
    if (membership.role === TenantMemberRole.ADMIN) {
      const adminCount = await this.tenantMemberRepository.count({
        where: { tenantId, role: TenantMemberRole.ADMIN },
      });

      const ownerCount = await this.tenantMemberRepository.count({
        where: { tenantId, role: TenantMemberRole.OWNER },
      });

      if (adminCount + ownerCount <= 1) {
        throw new BadRequestException(
          "You are the last administrator. Please assign another admin before leaving.",
        );
      }
    }

    await this.tenantMemberRepository.remove(membership);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: userId,
      action: AuditActionEnum.LEFT_TENANT,
      success: true,
      reason: `Left tenant ${membership.tenant.name}`,
      ipAddress: "system",
    });
  }

  /**
   * Approve a pending user for a tenant
   */
  async approveMember(
    tenantId: string,
    userId: string,
    approvedBy: string,
  ): Promise<User> {
    // Verify approver is tenant admin
    const isAdmin = await this.isTenantAdmin(approvedBy, tenantId);
    if (!isAdmin) {
      throw new ForbiddenException(
        "Only tenant administrators can approve members",
      );
    }

    // Check if user is a member of this tenant
    const membership = await this.tenantMemberRepository.findOne({
      where: { tenantId, userId },
    });

    if (!membership) {
      throw new NotFoundException("User is not a member of this tenant");
    }

    // Approve the user
    const user = await this.userService.approveUser(userId, approvedBy);

    // Get approver details
    const approver = await this.userService.findById(approvedBy);

    // Send approval email
    await this.emailService.sendUserApprovedEmail(
      user,
      approver?.getFullName() || "Tenant Administrator",
    );

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: approvedBy,
      action: AuditActionEnum.USER_APPROVED,
      success: true,
      reason: `Approved ${user.email} for access`,
      ipAddress: "system",
    });

    return user;
  }

  /**
   * Get pending members (users with pending status in the tenant)
   */
  async getPendingMembers(tenantId: string): Promise<TenantMember[]> {
    return this.tenantMemberRepository
      .createQueryBuilder("tm")
      .leftJoinAndSelect("tm.user", "user")
      .where("tm.tenantId = :tenantId", { tenantId })
      .andWhere("user.status = :status", { status: UserStatus.PENDING })
      .orderBy("tm.addedAt", "DESC")
      .getMany();
  }

  /**
   * Bulk add members to a tenant
   */
  async bulkAddMembers(
    tenantId: string,
    members: Array<{ email: string; role: TenantMemberRole }>,
    addedBy: string,
  ): Promise<{
    success: TenantMember[];
    failed: Array<{ email: string; reason: string }>;
  }> {
    // Verify the person adding is a tenant admin
    const isAdmin = await this.isTenantAdmin(addedBy, tenantId);
    if (!isAdmin) {
      throw new ForbiddenException(
        "Only tenant administrators can add members",
      );
    }

    const success: TenantMember[] = [];
    const failed: Array<{ email: string; reason: string }> = [];

    for (const member of members) {
      try {
        const addedMember = await this.addTenantMember(
          tenantId,
          member.email,
          member.role,
          addedBy,
        );
        success.push(addedMember);
      } catch (error) {
        failed.push({
          email: member.email,
          reason: error.reason,
        });
      }
    }

    return { success, failed };
  }

  /**
   * Search tenant members
   */
  async searchMembers(
    tenantId: string,
    searchTerm: string,
  ): Promise<TenantMember[]> {
    return this.tenantMemberRepository
      .createQueryBuilder("tm")
      .leftJoinAndSelect("tm.user", "user")
      .where("tm.tenantId = :tenantId", { tenantId })
      .andWhere(
        "(user.name ILIKE :search OR user.email ILIKE :search OR user.username ILIKE :search)",
        { search: `%${searchTerm}%` },
      )
      .orderBy("user.name", "ASC")
      .getMany();
  }
}
