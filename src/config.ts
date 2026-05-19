import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  BLOG_API_URL: z.string().url(),
  BLOG_API_KEY: z.string().min(10),
  MCP_NAME: z.string().default('blogging-backend-mcp'),
  MCP_VERSION: z.string().default('1.0.0'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error']).default('info'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().default(30),
  CORS_ORIGINS: z.string().default('*'),
});

export const config = envSchema.parse(process.env);
export type AppConfig = z.infer<typeof envSchema>;
