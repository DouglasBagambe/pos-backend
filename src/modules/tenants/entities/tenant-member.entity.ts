import {
  Entity,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  PrimaryColumn,
} from "typeorm";
import { Tenant } from "./tenant.entity";
import { User } from "src/modules/users/entities/user.entity";
import { TenantMemberRole } from "src/commons/shared/enums/users.enum";

@Entity("tenant_members")
export class TenantMember {
  @PrimaryColumn({ name: "tenant_id", length: 64 })
  tenantId: string;

  @PrimaryColumn({ name: "user_id", type: "uuid" })
  userId: string;

  @ManyToOne(() => Tenant, (tenant) => tenant.members, { onDelete: "CASCADE" })
  @JoinColumn({ name: "tenant_id" })
  tenant: Tenant;

  @ManyToOne(() => User, (user) => user.tenantMemberships, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "user_id" })
  user: User;

  @Column({
    type: "enum",
    enum: TenantMemberRole,
    default: TenantMemberRole.MEMBER,
  })
  role: TenantMemberRole;

  @Column({ name: "added_by", type: "uuid", nullable: true })
  addedBy?: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: "added_by" })
  addedByUser?: User;

  @CreateDateColumn({ name: "added_at", type: "timestamptz" })
  addedAt: Date;
}
