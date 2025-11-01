import { MembershipPermissionsEnum } from 'src/commons/shared/enums/tenants.enums';
import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('membership_permissions')
export class MembershipPermission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, type: 'enum', enum: MembershipPermissionsEnum })
  name: MembershipPermissionsEnum;

  @Column({ nullable: true })
  description?: string;
}
