import { User } from 'src/modules/users/entities/user.entity';
import {
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  VersionColumn,
  DeleteDateColumn,
  ManyToOne,
  BaseEntity as TypeOrmBaseEntity,
  Index,
  JoinColumn,
} from 'typeorm';

// Enum for supported ID types
export enum IdType {
  NUMBER = 'number',
  UUID = 'uuid',
  BIGINT = 'bigint',
  STRING = 'string',
}

// Type mapping for TypeORM column types
export const IdTypeColumnMap = {
  [IdType.NUMBER]: 'int',
  [IdType.UUID]: 'uuid',
  [IdType.BIGINT]: 'bigint',
  [IdType.STRING]: 'varchar',
} as const;

// Type mapping for TypeScript types
export type IdTypeMap = {
  [IdType.NUMBER]: number;
  [IdType.UUID]: string;
  [IdType.BIGINT]: string | number;
  [IdType.STRING]: string;
};

export abstract class BaseEntity<
  T extends IdType = IdType.NUMBER,
> extends TypeOrmBaseEntity {
  // This will be overridden in child classes with proper decorator
  id: IdTypeMap[T];
  
  @CreateDateColumn({ name: 'created_at' })
  @Index()
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  @Index()
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  creator?: User;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string;

  @ManyToOne(() => User, { nullable: true })
  @Index()
  updater: User;

  @VersionColumn({ name: 'version', default: 1 })
  version: number;

  // ========= Soft delete and activation helpers =========

  softDelete() {
    this.deletedAt = new Date();
  }

  restore() {
    this.deletedAt = null;
  }
}
