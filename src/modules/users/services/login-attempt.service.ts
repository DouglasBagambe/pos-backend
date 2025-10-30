import { Injectable, NotAcceptableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { subMinutes } from 'date-fns';
import { LoginAttemptEntity } from '../entities/login-attempts.entity';
import { User } from '../entities/user.entity';
import { UpdateLoginAttemptDto } from '../dtos/login-attempt.dto';
import { UserService } from './users.service';

@Injectable()
export class LoginAttemptService {
  constructor(
    @InjectRepository(LoginAttemptEntity)
    private readonly attemptRepo: Repository<LoginAttemptEntity>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async logAttempt(data: Partial<LoginAttemptEntity>) {
    const attempt = this.attemptRepo.create(data);
    return await this.attemptRepo.save(attempt);
  }

  // update the last login attempt for a user
  async updateLastAttempt(
    updateAttemptDto: UpdateLoginAttemptDto,
    id?: number,
  ): Promise<LoginAttemptEntity> {
    try {
      const lastAttempt = await this.attemptRepo.findOneBy({ id });

      if (lastAttempt) {
        // dynamically update fields
        Object.assign(lastAttempt, updateAttemptDto);
        if (updateAttemptDto.success === false) {
          lastAttempt.message = updateAttemptDto.failureReason || 'Unknown reason';
        }
        if (updateAttemptDto.otp) {
          lastAttempt.otp = updateAttemptDto.otp;
          lastAttempt.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // OTP valid for 5 minutes
        }

        return await this.attemptRepo.save(lastAttempt);
      }
    } catch (error) {
      console.error('Error updating last attempt:', error);
      throw new NotAcceptableException('Failed to update last login attempt');
    }
  }

  // update attempt entity with OTP and expiration
  async update(attempt: LoginAttemptEntity): Promise<LoginAttemptEntity> {
    try {
      return await this.attemptRepo.save(attempt);
    } catch (error) {
      console.error('Error updating attempt:', error);
      throw new NotAcceptableException('Failed to update login attempt');
    }
  }

  async getLastAttempt(email: string): Promise<LoginAttemptEntity | null> {
    return this.attemptRepo.findOne({
      where: { email },
      order: { attemptedAt: 'DESC' },
    });
  }

  async countRecentFailedAttempts(email: string, minutes: number): Promise<number> {
    const since = subMinutes(new Date(), minutes);
    return this.attemptRepo.count({
      where: {
        email,
        success: false,
        attemptedAt: MoreThan(since),
      },
    });
  }

  //

  async getLastFailedAttempt(email: string): Promise<LoginAttemptEntity | null> {
    return this.attemptRepo.findOne({
      where: { email, success: false },
      order: { attemptedAt: 'DESC' },
    });
  }

  async countFailedSince(email: string, since: Date): Promise<number> {
    return this.attemptRepo.count({
      where: {
        email,
        success: false,
        attemptedAt: MoreThan(since),
      },
    });
  }

  // get number of recent failed attempts in the last 10 minutes
  async countRecentFailedAttemptsInLast10Minutes(email: string): Promise<number> {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    return this.attemptRepo.count({
      where: {
        email,
        success: false,
        attemptedAt: MoreThan(tenMinutesAgo),
      },
    });
  }
  // get the latest successful login attempt for a user
  async verifyLastSuccessfulAttempt(email: string, otp: string): Promise<User | null> {
    const attempt = await this.attemptRepo.findOne({
      where: {
        email,
        success: true,
        otp,
        isOtpVerified: false,
      },

      order: { attemptedAt: 'DESC' },
    });
    // If attempt exists and OTP matches, check otpUsageCount max limit is 3 otherwise send new OTP
    if (attempt && attempt.otpUsageCount > 3) {
      throw new NotAcceptableException('OTP usage limit exceeded. Please request a new OTP.');
    }
    // increment usage count
    if (attempt) {
      attempt.otpUsageCount += 1;
      this.attemptRepo.save(attempt);
    }

    // check if otp expired
    if (attempt && attempt.otpExpiresAt && attempt.otpExpiresAt < new Date()) {
      throw new NotAcceptableException('OTP has expired. Please request a new OTP.');
    }

    if (attempt) {
      attempt.verifyOtp(otp);
      attempt.isOtpVerified = true;
      attempt.success = true;
      attempt.otpVerified = new Date();
      this.attemptRepo.save(attempt);
      const user = await this.userRepo.findOneBy({email: attempt.email});
      if (!user) {
        throw new NotAcceptableException('User not found for the provided email.');
      }
      user.isOnline = true;
      user.lastSeen = new Date();
      user.lastLoginAt = new Date();
      await this.userRepo.save(user);
      return user;
    } else {
      throw new NotAcceptableException('Invalid OTP used.');
    }
  }

  // update OTP Code
  async updateOtpCode(email: string, otp?: string): Promise<LoginAttemptEntity | null> {
    try {
      const attempt = await this.attemptRepo.findOne({
        where: { email, success: true },
        order: { attemptedAt: 'DESC' },
        relations: ['user', 'user.roles', 'user.roles.permissions'],
      });
      if (attempt) {
        attempt.otp = otp;
        attempt.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
        return await this.attemptRepo.save(attempt);
      }
      return null;
    } catch (e) {
      console.error(e);
    }
  }
}
