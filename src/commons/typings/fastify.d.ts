import { MultipartFile } from '@fastify/multipart';
import { User } from 'src/user/entities/user.entity';

declare module 'fastify' {
  export interface FastifyRequest {
    storedFiles: Record<string, MultipartFile>;
    user?: User;
    cookies?: {
      [key: string]: string;
    };
    files?: {
      buffer: Buffer;
      fieldname: string;
      filename: string;
      originalname: string;
      encoding: string;
      mimetype: string;
      size: number;
      buuffer: Buffer;
    }[];
    file?: {
      buffer: Buffer;
      fieldname: string;
      filename: string;
      originalname: string;
      encoding: string;
      mimetype: string;
      size: number;
      buuffer: Buffer;
    };
    csRFToken?: string;
  }
}

declare module '@fastify/multipart' {
  export interface MultipartFile {
    buffer: Buffer;
    fieldname: string;
    filename: string;
    originalname: string;
    encoding: string;
    mimetype: string;
    size: number;
    buuffer: Buffer;
  }
  export interface Multipart {
    file: MultipartFile;
    files: MultipartFile[];
  }
}
