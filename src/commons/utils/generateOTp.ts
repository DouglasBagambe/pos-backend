import crypto from 'crypto';
/**
 * Generates a secure 6-digit OTP using a cryptographically secure random number generator.
 * @returns {string} A 6-digit OTP as a string.
 */
export function generateSecureOTP(): string {
  return crypto.randomInt(100000, 1000000).toString();
}