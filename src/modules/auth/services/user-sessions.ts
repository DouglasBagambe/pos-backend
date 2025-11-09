import { Injectable } from '@nestjs/common';
import { RedisCacheService } from 'src/redis/redis-cache.service';
import { RedisService } from 'src/redis/redis.service';

@Injectable()
export class SessionService {
  constructor(private redisService: RedisService,
    private redisCacheService: RedisCacheService
  ) {}

  /**
   * Track all active sessions for a user using Redis Sets
   */
  async addActiveSession(userId: string, sessionId: string): Promise<void> {
    const key = `user:sessions:${userId}`;

    // ✅ Use RedisService for Set operations
    await this.redisService.sadd(key, sessionId);
    await this.redisService.expire(key, 604800); // 7 days
  }

  /**
   * Get all active sessions
   */
  async getActiveSessions(userId: string): Promise<string[]> {
    const key = `user:sessions:${userId}`;
    return await this.redisService.smembers(key);
  }

  /**
   * Remove a session
   */
  async removeSession(userId: string, sessionId: string): Promise<void> {
    const key = `user:sessions:${userId}`;
    await this.redisService.srem(key, sessionId);
  }

  /**
   * Logout from all devices
   */
  async logoutAllDevices(userId: string): Promise<void> {
    const key = `user:sessions:${userId}`;
    const sessions = await this.redisService.smembers(key);

    // Delete all sessions
    await Promise.all(
      sessions.map((sessionId) =>
        this.redisCacheService.invalidateSession(sessionId),
      ),
    );

    // Clear the set
    await this.redisService.del(key);
  }

  /**
   * Get session count
   */
  async getActiveSessionCount(userId: string): Promise<number> {
    const sessions = await this.getActiveSessions(userId);
    return sessions.length;
  }
}
