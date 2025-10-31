const expectedKeyMap = {
    phonenumber: 'phoneNumber',
    amount: 'amount',
    taxesinclusive: 'taxesInclusive',
    chargesisclusive: 'chargesInclusive'
};
type RawRecord = { [key: string]: any };
type NormalizedRecord = {
    phoneNumber: string;
    amount: number;
    taxesInclusive: boolean;
    chargesInclusive: boolean;
    telecom: string;
} | RawRecord;
/**
  
  /**
   * Remove spaces from a key and convert it to lowercase.
   * Example: "Phone Number" -> "phonenumber"
   */
  export function normalizeKey(key) {
    return key.replace(/\s+/g, '').toLowerCase();
  }
  
  /**
   * Parse a value into a boolean.
   * Returns true if the trimmed value starts with "true" (case-insensitive),
   * false if it starts with "false", otherwise defaults to true.
   */
  export function parseBooleanField(value) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const trimmed = value.trim().toLowerCase();
      if (trimmed.startsWith('true')) return true;
      if (trimmed.startsWith('false')) return false;
    }
    return true;
  }
  
  /**
   * Sanitizes a phone number to Uganda's international format.
   * If the number is already in international format (starts with "256" and is 12 digits), it is returned as is.
   * If it starts with '0' and is 10 digits, the leading '0' is replaced with "256".
   * If it has 9 digits, it is assumed the leading '0' is missing and "256" is prepended.
   * Throws an error if the format is unrecognized.
   */
  export function sanitizePhoneNumber(phoneNumber) {
    if (typeof phoneNumber !== 'string') {
      throw new Error('Phone number must be a string');
    }
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.startsWith('256') && digits.length === 12) {
      return digits;
    }
    if (digits.startsWith('0') && digits.length === 10) {
      return '256' + digits.substring(1);
    }
    if (digits.length === 9) {
      return '256' + digits;
    }
    throw new Error('Invalid phone number format');
  }
  
  /**
   * Determines the telecom provider based on a sanitized phone number.
   * It extracts the 4th and 5th digits and checks against provider codes.
   */
  export function determineTelecom(phoneNumber) {
    // Expected phoneNumber is 12 digits (e.g., "256789172796").
    const providerCodes = {
      airtel: ['70', '75', '74'],
      mtn: ['77', '78', '76'],
    };
    // Extract digits at positions 3 and 4 (0-indexed, after "256")
    const code = phoneNumber.substring(3, 5);
    for (const [provider, codes] of Object.entries(providerCodes)) {
      if (codes.includes(code)) {
        return provider;
      }
    }
    return 'Unknown';
  }
  
  /**
   * Normalizes a single record.
   * It keeps only the expected keys, validates required keys, parses booleans,
   * converts the amount to a number, sanitizes the phone number,
   * and appends a "telecom" field.
   *
   * @param {Object} record - The raw record to normalize.
   * @returns {Object} The normalized record.
   * @throws Error if any required key is missing or if the phone number is invalid.
   */
  export function normalizeRecord(record) {
    const normalized: NormalizedRecord = {};
    Object.keys(record).forEach((key) => {
      const normKey = normalizeKey(key);
      if (expectedKeyMap[normKey]) {
        normalized[expectedKeyMap[normKey]] = record[key];
      }
    });
    // Verify that all required keys are present.
    const required = ['phoneNumber', 'amount', 'taxesInclusive', 'chargesInclusive'];
    required.forEach((req) => {
      if (!(req in normalized)) {
        throw new Error(`Missing required key: ${req}`);
      }
    });
    normalized.taxesInclusive = parseBooleanField(normalized.taxesInclusive);
    normalized.chargesInclusive = parseBooleanField(normalized.chargesInclusive);
    normalized.amount = Number(normalized.amount);
    
    // Sanitize phoneNumber and determine telecom.
    normalized.phoneNumber = sanitizePhoneNumber(normalized.phoneNumber);
    normalized.telecom = determineTelecom(normalized.phoneNumber);
    
    return normalized;
  }
  
  /**
   * Normalizes data that can be either an array (CSV) or an object of arrays (multiple sheets from Excel).
   *
   * @param {Array|Object} data - The parsed data.
   * @returns {Array|Object} The normalized data.
   */
  export function normalizeData(data) {
    if (Array.isArray(data)) {
      return data.map(normalizeRecord);
    } else if (data && typeof data === 'object') {
      const normalizedObj = {};
      Object.keys(data).forEach((sheetName) => {
        if (Array.isArray(data[sheetName])) {
          normalizedObj[sheetName] = data[sheetName].map(normalizeRecord);
        } else {
          normalizedObj[sheetName] = data[sheetName];
        }
      });
      return normalizedObj;
    }
    return data;
  }
