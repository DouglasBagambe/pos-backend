import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, MoreThan, Between } from 'typeorm';
import { LoginAttempt } from 'src/database/entities/login-attempt.entity';

@Injectable()
export class LoginAttemptService {
  constructor(
    @InjectRepository(LoginAttempt)
    private readonly loginAttemptRepository: Repository<LoginAttempt>,
  ) {}

  async createAttempt(data: {
    email: string;
    ip: string;
    userAgent: string;
    success: boolean;
    authProvider: string;
    message?: string;
    userId?: string;
    metadata?: Record<string, any>;
  }): Promise<LoginAttempt> {
    const attempt = this.loginAttemptRepository.create({
      email: data.email.toLowerCase(),
      ip: data.ip,
      userAgent: data.userAgent,
      success: data.success,
      authProvider: data.authProvider,
      message: data.message,
      userId: data.userId,
      metadata: data.metadata || {},
    });

    return this.loginAttemptRepository.save(attempt);
  }

  async countRecentFailedAttempts(
    email: string,
    withinMinutes: number = 15,
  ): Promise<number> {
    const since = new Date(Date.now() - withinMinutes * 60 * 1000);

    return this.loginAttemptRepository.count({
      where: {
        email: email.toLowerCase(),
        success: false,
        attemptedAt: MoreThan(since),
      },
    });
  }

  async getRecentAttempts(
    email: string,
    limit: number = 10,
  ): Promise<LoginAttempt[]> {
    return this.loginAttemptRepository.find({
      where: { email: email.toLowerCase() },
      order: { attemptedAt: 'DESC' },
      take: limit,
    });
  }

  async getUserAttempts(
    userId: string,
    limit: number = 50,
  ): Promise<LoginAttempt[]> {
    return this.loginAttemptRepository.find({
      where: { userId },
      order: { attemptedAt: 'DESC' },
      take: limit,
    });
  }

  async getAttemptsByDateRange(
    startDate: Date,
    endDate: Date,
    filters?: {
      success?: boolean;
      authProvider?: string;
      email?: string;
    },
  ): Promise<LoginAttempt[]> {
    const query = this.loginAttemptRepository.createQueryBuilder('attempt');

    query.where('attempt.attemptedAt BETWEEN :startDate AND :endDate', {
      startDate,
      endDate,
    });

    if (filters?.success !== undefined) {
      query.andWhere('attempt.success = :success', {
        success: filters.success,
      });
    }

    if (filters?.authProvider) {
      query.andWhere('attempt.authProvider = :authProvider', {
        authProvider: filters.authProvider,
      });
    }

    if (filters?.email) {
      query.andWhere('attempt.email = :email', {
        email: filters.email.toLowerCase(),
      });
    }

    return query.orderBy('attempt.attemptedAt', 'DESC').getMany();
  }

  async getFailedAttemptsStats(withinHours: number = 24): Promise<{
    total: number;
    uniqueEmails: number;
    uniqueIps: number;
    topAttemptedEmails: Array<{ email: string; count: number }>;
  }> {
    const since = new Date(Date.now() - withinHours * 60 * 60 * 1000);

    const attempts = await this.loginAttemptRepository.find({
      where: {
        success: false,
        attemptedAt: MoreThan(since),
      },
    });

    const uniqueEmails = new Set(attempts.map((a) => a.email)).size;
    const uniqueIps = new Set(attempts.map((a) => a.ip)).size;

    // Count attempts by email
    const emailCounts = attempts.reduce(
      (acc, attempt) => {
        acc[attempt.email] = (acc[attempt.email] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    const topAttemptedEmails = Object.entries(emailCounts)
      .map(([email, count]) => ({ email, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      total: attempts.length,
      uniqueEmails,
      uniqueIps,
      topAttemptedEmails,
    };
  }

  async cleanOldAttempts(olderThanDays: number = 90): Promise<number> {
    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000,
    );

    const result = await this.loginAttemptRepository.delete({
      attemptedAt: LessThan(cutoffDate),
    });

    return result.affected || 0;
  }

  async getLastSuccessfulLogin(email: string): Promise<LoginAttempt | null> {
    return this.loginAttemptRepository.findOne({
      where: {
        email: email.toLowerCase(),
        success: true,
      },
      order: { attemptedAt: 'DESC' },
    });
  }

  async hasRecentSuccessfulLogin(
    email: string,
    withinMinutes: number = 5,
  ): Promise<boolean> {
    const since = new Date(Date.now() - withinMinutes * 60 * 1000);

    const count = await this.loginAttemptRepository.count({
      where: {
        email: email.toLowerCase(),
        success: true,
        attemptedAt: MoreThan(since),
      },
    });

    return count > 0;
  }

  async getLoginStatsByProvider(
    startDate: Date,
    endDate: Date,
  ): Promise<Array<{ provider: string; total: number; successful: number }>> {
    const attempts = await this.getAttemptsByDateRange(startDate, endDate);

    const statsByProvider = attempts.reduce(
      (acc, attempt) => {
        if (!acc[attempt.authProvider]) {
          acc[attempt.authProvider] = { total: 0, successful: 0 };
        }
        acc[attempt.authProvider].total++;
        if (attempt.success) {
          acc[attempt.authProvider].successful++;
        }
        return acc;
      },
      {} as Record<string, { total: number; successful: number }>,
    );

    return Object.entries(statsByProvider).map(([provider, stats]) => ({
      provider,
      total: stats.total,
      successful: stats.successful,
    }));
  }
}
