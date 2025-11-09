import { Injectable, Inject, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import { Cache } from 'cache-manager';

@Injectable()
export class RedisCacheService {
  private readonly logger = new Logger(RedisCacheService.name);
  private readonly defaultTTL: number;

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private configService: ConfigService,
  ) {
    this.defaultTTL = this.configService.get<number>('REDIS_TTL', 3600);
  }

  /**
   * Cache any data with flexible key
   * @param key - Full cache key (e.g., "user:id:123", "user:email:test@example.com")
   * @param data - Data to cache
   * @param ttl - TTL in seconds (optional)
   */
  async cacheUser(key: string, data: any, ttl?: number): Promise<void> {
    try {
      const cacheTTL = (ttl || this.defaultTTL) * 1000; // Convert to ms
      await this.cacheManager.set(key, data, cacheTTL);
      this.logger.debug(`✅ Cached: ${key}`);
    } catch (error) {
      this.logger.error(`❌ Failed to cache ${key}: ${error.message}`);
    }
  }

  /**
   * Get cached data
   * @param key - Full cache key
   */
  async getCachedUser(key: string): Promise<any> {
    try {
      const cached = await this.cacheManager.get(key);
      if (cached) {
        this.logger.debug(`🎯 Cache hit: ${key}`);
      } else {
        this.logger.debug(`❌ Cache miss: ${key}`);
      }
      return cached;
    } catch (error) {
      this.logger.error(
        `❌ Failed to get cached data ${key}: ${error.message}`,
      );
      return null;
    }
  }

  /**
   * Invalidate cached data
   * @param key - Full cache key
   */
  async invalidateUser(key: string): Promise<void> {
    try {
      await this.cacheManager.del(key);
      this.logger.debug(`🗑️ Invalidated: ${key}`);
    } catch (error) {
      this.logger.error(`❌ Failed to invalidate ${key}: ${error.message}`);
    }
  }

  /**
   * Invalidate multiple keys
   */
  async invalidateMultiple(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.invalidateUser(key)));
  }

  // ============ Session Management ============

  /**
   * Cache session data
   */
  async cacheSession(
    sessionId: string,
    sessionData: any,
    ttl: number = 604800, // 7 days
  ): Promise<void> {
    const key = `session:${sessionId}`;
    await this.cacheUser(key, sessionData, ttl);
  }

  /**
   * Get cached session
   */
  async getCachedSession(sessionId: string): Promise<any> {
    const key = `session:${sessionId}`;
    return await this.getCachedUser(key);
  }

  /**
   * Invalidate session
   */
  async invalidateSession(sessionId: string): Promise<void> {
    const key = `session:${sessionId}`;
    await this.invalidateUser(key);
  }

  // ============ Token Blacklist ============

  /**
   * Blacklist token (for logout)
   */
  async blacklistToken(token: string, ttl: number): Promise<void> {
    const key = `blacklist:${token}`;
    await this.cacheUser(key, 'revoked', ttl);
  }

  /**
   * Check if token is blacklisted
   */
  async isTokenBlacklisted(token: string): Promise<boolean> {
    const key = `blacklist:${token}`;
    const result = await this.getCachedUser(key);
    return result === 'revoked';
  }

  // ============ Batch Operations ============

  /**
   * Get multiple cached values
   */
  async getMultiple(keys: string[]): Promise<Map<string, any>> {
    const results = new Map<string, any>();
    await Promise.all(
      keys.map(async (key) => {
        const value = await this.getCachedUser(key);
        if (value) {
          results.set(key, value);
        }
      }),
    );
    return results;
  }

  /**
   * Cache multiple values
   */
  async cacheMultiple(
    entries: Array<{ key: string; value: any; ttl?: number }>,
  ): Promise<void> {
    await Promise.all(
      entries.map(({ key, value, ttl }) => this.cacheUser(key, value, ttl)),
    );
  }

  // ============ Utility Methods ============

  /**
   * Clear all cache (use with caution)
   */
  /**
   * Clear all cache entries one by one (use with caution)
   */
  async clearAll(): Promise<void> {
    try {
      const store: any = (this.cacheManager as any).store;

      // 🧩 Get all keys (supported in Redis stores)
      const keys: string[] =
        typeof store?.keys === 'function' ? await store.keys() : [];

      if (!keys.length) {
        this.logger.warn('⚠️ No cache keys found to clear.');
        return;
      }

      this.logger.warn(`🧹 Clearing ${keys.length} cache keys...`);

      // 🗑️ Delete each key individually
      for (const key of keys) {
        await this.cacheManager.del(key);
        this.logger.debug(`🗑️ Deleted cache key: ${key}`);
      }

      this.logger.warn('✅ Cleared all cache entries successfully');
    } catch (error) {
      this.logger.error(`❌ Failed to clear cache: ${error.message}`);
    }
  }

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    const value = await this.getCachedUser(key);
    return value !== null && value !== undefined;
  }
}
