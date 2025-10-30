import { Logger, Injectable } from '@nestjs/common';

@Injectable()
export class NumberFormatter {
  private logger = new Logger('NumberFormatter');

  private providerCodesMobileOnly: Record<string, string[]> = {
    airtel: ['70', '75', '74'],
    mtn: ['77', '78', '76', '79'],
  };

  /**
   * Get the mobile provider based on the phone number.
   *
   * @param {string} phoneNumber - The 12-character phone number (e.g., '256789172796').
   */
  determineTelecom(phoneNumber: string): { telecom: string; msisdn: string } | null {
    const sanitizedResult = this.sanitizePhoneNumber(phoneNumber);

    if (!sanitizedResult || sanitizedResult.length < 12) {
      this.logger.warn(`Invalid phone number format: ${phoneNumber}`);
      return null;
    }

    const providerCode = this.getCharactersAtPosition4And5(sanitizedResult);
    if (!providerCode) {
      return null;
    }

    for (const [provider, codes] of Object.entries(this.providerCodesMobileOnly)) {
      if (codes.includes(providerCode)) {
        return { telecom: provider, msisdn: sanitizedResult };
      }
    }

    this.logger.warn(`No matching telecom found for number: ${phoneNumber}`);
    return null;
  }

  private getCharactersAtPosition4And5(numberString: string): string | null {
    if (numberString.length !== 12) {
      this.logger.warn(`Number ${numberString} is too short, unknown provider`);
      return null;
    }
    return numberString.substring(3, 5);
  }

  sanitizePhoneNumber(phoneNumber: string): string {
    if (!phoneNumber) {
      this.logger.error('Phone number is null or undefined');
      return '';
    }

    const sanitizedPhoneNumber = phoneNumber.replace(/[^0-9]/g, '');

    if (sanitizedPhoneNumber.startsWith('256') && sanitizedPhoneNumber.length === 12) {
      return sanitizedPhoneNumber;
    }

    if (sanitizedPhoneNumber.startsWith('0')) {
      if (sanitizedPhoneNumber.length === 13) {
        return sanitizedPhoneNumber.substring(1); // Remove the leading zero
      }
      if (sanitizedPhoneNumber.length === 10) {
        return `256${sanitizedPhoneNumber.substring(1)}`;
      }
    }

    if (sanitizedPhoneNumber.length === 9) {
      return `256${sanitizedPhoneNumber}`;
    }

    this.logger.error(`Invalid phone number: ${phoneNumber}`);
    return '';
  }
}
