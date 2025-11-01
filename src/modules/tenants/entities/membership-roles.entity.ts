import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { MembershipPermission } from './membership-permissions.entity';
import { Membership } from './membership.entity';
import { MembershipRoleEnum } from 'src/commons/shared/enums/tenants.enums';

@Entity('membership_roles')
export class MembershipRole {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, type: 'enum', enum: MembershipRoleEnum })
  name: MembershipRoleEnum;

  @Column({ nullable: true })
  description?: string;

  @ManyToMany(() => MembershipPermission, { eager: true, cascade: true })
  @JoinTable({
    name: 'member_role_permissions',
    joinColumn: { name: 'member_role_id' },
    inverseJoinColumn: { name: 'member_permission_id' },
  })
  permissions: MembershipPermission[];

  @ManyToMany(() => Membership, (member) => member.roles)
  members: Membership[];
}
