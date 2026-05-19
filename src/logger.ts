import pino from 'pino';
import { config } from './config.js';

export const logger = pino({
  level: config.LOG_LEVEL,
  transport: config.NODE_ENV === 'production'
    ? undefined // Raw JSON to stdout (Docker/Cloud friendly)
    : { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } },
});
