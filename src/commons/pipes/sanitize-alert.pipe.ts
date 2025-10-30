import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class SanitizeJsonPipe implements PipeTransform {
  transform(value: any) {
    try {
      // If value is already an object (parsed), return as is
      if (typeof value === 'object' && value !== null) {
        return value;
      }

      // Try to handle strings that look like JSON
      if (typeof value === 'string') {
        const cleaned = this.cleanInvalidJson(value);
        return JSON.parse(cleaned);
      }

      throw new Error('Invalid JSON structure');
    } catch (err) {
      throw new BadRequestException({
        message: err.message ?? 'Invalid JSON',
      });
    }
  }

  private cleanInvalidJson(jsonString: string): string {
    return jsonString
      .replace(/[\u2018\u2019]/g, "'") // Replace fancy single quotes
      .replace(/[\u201C\u201D]/g, '"') // Replace fancy double quotes
      .replace(/,\s*}/g, '}') // Remove trailing commas before }
      .replace(/,\s*]/g, ']') // Remove trailing commas before ]
      .replace(/(\r\n|\n|\r)/gm, ''); // Strip newlines (optional)
  }
}
