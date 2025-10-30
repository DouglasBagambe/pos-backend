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
  } from 'typeorm';
  
  export abstract class BaseEntity extends TypeOrmBaseEntity {
    @PrimaryGeneratedColumn()
    id: number;
  
    @CreateDateColumn({ name: 'created_at' })
    @Index()
    createdAt: Date;
  
    @UpdateDateColumn({ name: 'updated_at' })
    @Index()
    updatedAt: Date;
  
    @DeleteDateColumn({ name: 'deleted_at', nullable: true })
    deletedAt: Date;
  
    @ManyToOne(() => User, { nullable: true })
    @Index()
    createdBy: User;
  
    @ManyToOne(() => User, { nullable: true })
    @Index()
    updatedBy: User;
  
    @VersionColumn({ name: 'version', default: 1 })
    version: number;
  
    @Column({ name: 'is_active', type: 'boolean', default: true })
    @Index()
    isActive: boolean;
  
    // ========= Soft delete and activation helpers =========
  
    softDelete() {
      this.isActive = false;
      this.deletedAt = new Date();
    }
  
    activate() {
      this.isActive = true;
      this.deletedAt = null;
    }
  }