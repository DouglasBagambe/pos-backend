// src/commons/services/redis-cache.service.ts
import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';

@Injectable()
export class RedisCacheService {
  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  // User cache
  async cacheUser(
    userId: string,
    user: any,
    ttl: number = 3600,
  ): Promise<void> {
    const key = `user:${userId}`;
    await this.cacheManager.set(key, user, ttl * 1000); // Convert to ms
  }

  async getCachedUser(userId: string): Promise<any> {
    const key = `user:${userId}`;
    return await this.cacheManager.get(key);
  }

  async invalidateUser(userId: string): Promise<void> {
    const key = `user:${userId}`;
    await this.cacheManager.del(key);
  }

  // Session cache
  async cacheSession(
    sessionId: string,
    sessionData: any,
    ttl: number = 604800, // 7 days
  ): Promise<void> {
    const key = `session:${sessionId}`;
    await this.cacheManager.set(key, sessionData, ttl * 1000);
  }

  async getCachedSession(sessionId: string): Promise<any> {
    const key = `session:${sessionId}`;
    return await this.cacheManager.get(key);
  }

  async invalidateSession(sessionId: string): Promise<void> {
    const key = `session:${sessionId}`;
    await this.cacheManager.del(key);
  }

  // Token blacklist for logout
  async blacklistToken(token: string, ttl: number): Promise<void> {
    const key = `blacklist:${token}`;
    await this.cacheManager.set(key, 'revoked', ttl * 1000);
  }

  async isTokenBlacklisted(token: string): Promise<boolean> {
    const key = `blacklist:${token}`;
    const result = await this.cacheManager.get(key);
    return result === 'revoked';
  }

  // User roles cache
  async cacheUserRoles(
    userId: string,
    roles: any[],
    ttl: number = 3600,
  ): Promise<void> {
    const key = `user:roles:${userId}`;
    await this.cacheManager.set(key, roles, ttl * 1000);
  }

  async getCachedUserRoles(userId: string): Promise<any[]> {
    const key = `user:roles:${userId}`;
    return await this.cacheManager.get(key);
  }
}
