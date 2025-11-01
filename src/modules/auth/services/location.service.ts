import {
  Injectable,
  Logger,
  Inject,
  BadRequestException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { User } from 'src/modules/users/entities/user.entity';
import { EmailService } from 'src/notifications/email.service';
import { UserService } from 'src/modules/users/services/users.service';
import { SmsService } from 'src/notifications/sms.service';

interface LocationData {
  ip: string;
  country?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}

@Injectable()
export class LocationService {
  private readonly logger = new Logger(LocationService.name);

  constructor(
    private readonly httpService: HttpService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly emailService: EmailService,
    private readonly smsService: SmsService,
    private readonly userService: UserService,
  ) {}

  /**
   * Detect user location using IP, with caching to reduce API calls.
   */
  async detectLocation(ip: string): Promise<LocationData> {
    if (
      ip === '127.0.0.1' ||
      ip === '::1' ||
      ip.startsWith('192.168.') ||
      ip.startsWith('10.') ||
      ip === 'unknown'
    ) {
      return { ip };
    }

    const cacheKey = `loc:${ip}`;
    const cached = await this.cacheManager.get<LocationData>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for IP ${ip}`);
      return cached;
    }

    try {
      const response = await firstValueFrom(
        this.httpService.get(`https://ipapi.co/${ip}/json/`),
      );

      const location: LocationData = {
        ip,
        country: response.data.country_name,
        city: response.data.city,
        latitude: response.data.latitude,
        longitude: response.data.longitude,
      };

      await this.cacheManager.set(cacheKey, location, 3600); // cache 1h
      this.logger.debug(`Cached new IP location: ${ip}`);
      return location;
    } catch (error) {
      this.logger.error(
        `Failed to detect location for IP ${ip}: ${error.message}`,
      );
      return { ip };
    }
  }

  /**
   * Check for unusual login location and notify user via email/SMS if necessary.
   */
  async checkAndNotifyUnusualLocation(
    actionUser: User,
    ip: string,
    timestamp: Date,
  ): Promise<void> {
    const user = await this.userService.findById(actionUser.id);
    if (!user) throw new BadRequestException('User not found');

    const location = await this.detectLocation(ip);

    const isKnown = this.isLocationKnown(user, ip, location.country);

    if (!isKnown && location.country) {
      this.logger.warn(
        `Unusual login location for user ${user.email}: ${location.city}, ${location.country}`,
      );

      await this.emailService.sendUnusualLocationEmail(
        user,
        location,
        timestamp,
      );

      if (user.phoneNumber) {
        await this.smsService.sendUnusualLocationSms(
          user.phoneNumber,
          `${location.city || 'Unknown'}, ${location.country}`,
        );
      }
    }

    await this.addKnownLocation(user.id, location);
    await this.userService.updateUser(user.id, {
      lastLoginLocation: {
        country: location.country,
        city: location.city,
        latitude: location.latitude,
        longitude: location.longitude,
      },
    });
  }

  /**
   * Add a new known location to the user profile.
   */
  private async addKnownLocation(
    userId: string,
    location: LocationData,
  ): Promise<void> {
    const user = await this.userService.findById(userId);
    if (!user) return;

    const knownLocations = user.knownLocations || [];

    const existingIndex = knownLocations.findIndex(
      (loc) => loc.ip === location.ip,
    );

    if (existingIndex >= 0) {
      knownLocations[existingIndex].lastSeen = new Date().toISOString();
    } else {
      knownLocations.push({
        ip: location.ip,
        country: location.country,
        city: location.city,
        lastSeen: new Date().toISOString(),
      });

      if (knownLocations.length > 10) {
        knownLocations.shift(); // keep last 10
      }
    }

    await this.userService.updateUser(userId, { knownLocations });
  }

  /**
   * Check if a given IP/country is already a known location for the user.
   */
  private isLocationKnown(user: User, ip: string, country?: string): boolean {
    return (
      user.knownLocations?.some(
        (loc) => loc.ip === ip || (country && loc.country === country),
      ) ?? false
    );
  }
}
