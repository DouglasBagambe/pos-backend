import * as path from 'path';

export function getFileExtension(filename: string): string {
  return path.extname(filename).toLowerCase();
}
