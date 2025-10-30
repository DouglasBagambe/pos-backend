/**
   * Case Number Generator Utility
   * Generates unique case numbers with configurable formats
   */
export class CaseNumberGenerator {
    private static readonly DEFAULT_PREFIX = 'CASE';
    private static readonly DEFAULT_YEAR_FORMAT = 'YYYY';
  
    /**
     * Generate a unique case number
     * Format: PREFIX-YEAR-SEQUENCE
     * Example: CASE-2024-001234
     */
    static generate(
      prefix: string = CaseNumberGenerator.DEFAULT_PREFIX,
      includeYear: boolean = true,
      sequenceLength: number = 6,
    ): string {
      const year = includeYear ? new Date().getFullYear() : null;
      const timestamp = Date.now().toString().slice(-sequenceLength);
      const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
      
      const parts = [prefix];
      if (year) {
        parts.push(year.toString());
      }
      parts.push(`${timestamp}${random}`.slice(0, sequenceLength));
      
      return parts.join('-');
    }
  
    /**
     * Validate case number format
     */
    static validate(caseNumber: string, expectedPrefix?: string): boolean {
      if (!caseNumber || typeof caseNumber !== 'string') {
        return false;
      }
  
      const parts = caseNumber.split('-');
      if (parts.length < 2) {
        return false;
      }
  
      if (expectedPrefix && parts[0] !== expectedPrefix) {
        return false;
      }
  
      // Check if last part is numeric
      const lastPart = parts[parts.length - 1];
      return /^\d+$/.test(lastPart);
    }
  
    /**
     * Extract components from case number
     */
    static parse(caseNumber: string): {
      prefix: string;
      year?: number;
      sequence: string;
      isValid: boolean;
    } {
      const defaultResult = {
        prefix: '',
        sequence: '',
        isValid: false,
      };
  
      if (!CaseNumberGenerator.validate(caseNumber)) {
        return defaultResult;
      }
  
      const parts = caseNumber.split('-');
      const prefix = parts[0];
      const sequence = parts[parts.length - 1];
      
      let year: number | undefined;
      if (parts.length === 3 && /^\d{4}$/.test(parts[1])) {
        year = parseInt(parts[1], 10);
      }
  
      return {
        prefix,
        year,
        sequence,
        isValid: true,
      };
    }
  }