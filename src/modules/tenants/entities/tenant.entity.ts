import { User } from "src/modules/users/entities/user.entity";
import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from "typeorm";
import { TenantMember } from "./tenant-member.entity";

@Entity("tenants")
export class Tenant {
  @PrimaryColumn({ length: 64 })
  id: string; // Slug: 'tenant-platform'

  @Column({ length: 255 })
  name: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy?: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: "created_by" })
  creator?: User;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @Column({ type: "text", array: true, default: () => "ARRAY[]::TEXT[]" })
  tags: string[];

  @Column({ type: "jsonb", default: {} })
  metadata: Record<string, any>;

  @OneToMany(() => TenantMember, (tm) => tm.tenant)
  members: TenantMember[];
}
