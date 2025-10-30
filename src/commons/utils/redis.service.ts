import { Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService {
  private readonly client: Redis;
  private readonly logger = new Logger(RedisService.name);

  constructor() {
    this.client = new Redis({
      host: process.env.REDIS_HOST,
      port: +process.env.REDIS_PORT,
      db: 0,
      password: process.env.REDIS_PASS,
      maxRetriesPerRequest: 3,
    });

    this.client.on('connect', () => {
      this.logger.log('Connected to Redis');
    });

    this.client.on('error', (error) => {
      this.logger.error('Redis connection error:', error);
    });
  }

  /** Return raw ioredis instance */
  getClient(): Redis {
    return this.client;
  }

  /* ---------------- single key ---------------- */
  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    const stringValue = JSON.stringify(value);
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, stringValue);
    } else {
      await this.client.set(key, stringValue);
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const value = await this.client.get(key);
    return value ? JSON.parse(value) : null;
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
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

  /** Set key only if not exists (SETNX) with optional TTL */
  async setnx(key: string, value: string, ttlSec?: number): Promise<boolean> {
    const result = await this.client.setnx(key, value);
    if (result === 1 && ttlSec) {
      await this.client.expire(key, ttlSec);
    }
    return result === 1;
  }

  /** Set TTL (seconds) on an existing key */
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

    sub.on('message', (chan, msg) => {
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
