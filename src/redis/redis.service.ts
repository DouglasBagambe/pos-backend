import { ConfigType } from '@nestjs/config';
import {Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { redisConfig } from 'src/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly client: Redis;
  private readonly logger = new Logger(RedisService.name);

  constructor(
    @Inject(redisConfig.KEY)
    private readonly redis: ConfigType<typeof redisConfig>,
  ) {
    this.client = new Redis({
      host: this.redis.host,
      port: this.redis.port,
      password: this.redis.password,
      maxRetriesPerRequest: 3,
    });
  }

  onModuleInit() {
    this.client.on("connect", () => this.logger.log("✅ Connected to Redis"));
    this.client.on("error", (err) => this.logger.error("❌ Redis error:", err));
  }

  onModuleDestroy() {
    if (this.client) this.client.quit();
  }

  async set(key: string, value: any, ttlSeconds?: number) {
    const stringified =
      typeof value === "string" ? value : JSON.stringify(value);
    if (ttlSeconds) {
      await this.client.set(key, stringified, "EX", ttlSeconds);
    } else {
      await this.client.set(key, stringified);
    }
  }
  /** Return raw ioredis instance */
  getClient(): Redis {
    return this.client;
  }

  async get<T>(key: string): Promise<T | null> {
    const value = await this.client.get(key);
    return value ? JSON.parse(value) : null;
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async keys(pattern: string): Promise<string[]> {
    return this.client.keys(pattern);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key);
    return result === 1;
  }

  /* ---------------- multiple keys ---------------- */
  async mset(values: Record<string, any>, ttlSeconds?: number): Promise<void> {
    const flat: string[] = [];
    for (const [k, v] of Object.entries(values)) {
      flat.push(k, JSON.stringify(v));
    }
    await this.client.mset(flat);

    // TTL must be set separately per key if provided
    if (ttlSeconds) {
      await Promise.all(
        Object.keys(values).map((k) => this.client.expire(k, ttlSeconds)),
      );
    }
  }

  async mget<T = any>(keys: string[]): Promise<(T | null)[]> {
    const values = await this.client.mget(keys);
    return values.map((v) => (v ? JSON.parse(v) : null));
  }

  async mdel(keys: string[]): Promise<void> {
    if (!keys || keys.length === 0) return;
    await this.client.del(...keys);
  }

  /* ---------------- atomic counters ---------------- */
  async incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  async decr(key: string): Promise<number> {
    return this.client.decr(key);
  }

  /**
   * Set a key only if it does not already exist (SETNX).
   * Optionally apply TTL (expire in seconds).
   *
   * @param key Redis key
   * @param value Value to store
   * @param ttlSec Optional expiry in seconds
   * @returns true if key was set, false if it already existed
   */
  async setnx(key: string, value: string, ttlSec?: number): Promise<boolean> {
    const result = await this.client.setnx(key, value);
    if (result === 1 && ttlSec) {
      await this.client.expire(key, ttlSec);
    }
    return result === 1;
  }

  /**
   * Set TTL (time-to-live) in seconds on an existing key.
   * Returns true if the timeout was set, false if key does not exist.
   */
  async expire(key: string, ttlSec: number): Promise<boolean> {
    const result = await this.client.expire(key, ttlSec);
    return result === 1;
  }

  /* ---------------- lists (queues / logs) ---------------- */
  async lpush(key: string, value: any): Promise<void> {
    await this.client.lpush(key, JSON.stringify(value));
  }

  async rpush(key: string, value: any): Promise<void> {
    await this.client.rpush(key, JSON.stringify(value));
  }

  async lrange<T = any>(key: string, start = 0, stop = -1): Promise<T[]> {
    const values = await this.client.lrange(key, start, stop);
    return values.map((v) => JSON.parse(v));
  }

  async ltrim(key: string, start: number, stop: number): Promise<void> {
    await this.client.ltrim(key, start, stop);
  }

  async llen(key: string): Promise<number> {
    return this.client.llen(key);
  }

  /* ---------------- sets (sessions, active jobs, etc.) ---------------- */
  async sadd(key: string, ...members: string[]): Promise<number> {
    return this.client.sadd(key, ...members);
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    return this.client.srem(key, ...members);
  }

  async smembers(key: string): Promise<string[]> {
    return this.client.smembers(key);
  }

  async sismember(key: string, member: string): Promise<boolean> {
    const result = await this.client.sismember(key, member);
    return result === 1;
  }

  /* ---------------- pub/sub (optional for events) ---------------- */
  async publish(channel: string, message: any): Promise<number> {
    return this.client.publish(channel, JSON.stringify(message));
  }

  async subscribe(
    channel: string,
    handler: (message: any) => void,
  ): Promise<void> {
    const sub = new Redis({
      host: process.env.REDIS_HOST,
      port: +process.env.REDIS_PORT,
      password: process.env.REDIS_PASS,
    });

    sub.on("message", (chan, msg) => {
      if (chan === channel) {
        try {
          handler(JSON.parse(msg));
        } catch {
          handler(msg);
        }
      }
    });

    await sub.subscribe(channel);
  }
}

