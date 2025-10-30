import { NumberFormatter } from './formatNumber'; // Adjust the path as needed

// Mapping from normalized key (no spaces, lowercased) to the expected key.
const expectedKeyMap: Record<string, string> = {
  phonenumber: 'phoneNumber',
  amount: 'amount',
  taxesinclusive: 'taxesInclusive',
  chargesinclusive: 'chargesInclusive',
};

/**
 * Normalizes a key by removing spaces and lowercasing.
 * Example: "Phone Number" -> "phonenumber"
 */
export function normalizeKey(key: string): string {
  return key.replace(/\s+/g, '').toLowerCase();
}

/**
 * Parses a value into a boolean.
 * If the trimmed value starts with "true" (case-insensitive), returns true.
 * If it starts with "false", returns false.
 * Defaults to true if not clear.
 */
export function parseBooleanField(value: any): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    if (trimmed.startsWith('true')) return true;
    if (trimmed.startsWith('false')) return false;
  }
  return true;
}

/**
 * Normalizes a record:
 * - Only keeps expected keys, mapping them to:
 *   phoneNumber, amount, taxesInclusive, chargesInclusive.
 * - Throws an error if any required key is missing.
 * - Converts amount to a number and parses boolean fields.
 * - Sanitizes the phoneNumber and appends an extra field "telecom".
 *
 * @param record - The raw record (object) to normalize.
 * @returns The normalized record.
 * @throws Error if any required key is missing or the phone number is invalid.
 */
export function normalizeRecord(record: any): any {
  const normalized: any = {};
  // Map only the expected keys.
  Object.keys(record).forEach(key => {
    const normKey = normalizeKey(key);
    if (expectedKeyMap[normKey]) {
      normalized[expectedKeyMap[normKey]] = record[key];
    }
  });

  // Required keys to be present.
  const required = ['phoneNumber', 'amount', 'taxesInclusive', 'chargesInclusive'];
  for (const req of required) {
    if (!(req in normalized)) {
      throw new Error(`Missing required key: ${req}`);
    }
  }

  // Parse boolean fields.
  normalized.taxesInclusive = parseBooleanField(normalized.taxesInclusive);
  normalized.chargesInclusive = parseBooleanField(normalized.chargesInclusive);

  // Convert amount to a number.
  normalized.amount = Number(normalized.amount);

  // Sanitize the phone number and determine the telecom.
  const nf = new NumberFormatter();
  const sanitizedPhone = nf.sanitizePhoneNumber(normalized.phoneNumber);
  if (!sanitizedPhone) {
    throw new Error(`Invalid phone number: ${normalized.phoneNumber}`);
  }
  normalized.phoneNumber = sanitizedPhone;
  const telecomInfo = nf.determineTelecom(sanitizedPhone);
  normalized.telecom = telecomInfo ? telecomInfo.telecom : 'Unknown';

  return normalized;
}
