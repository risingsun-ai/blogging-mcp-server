import { logger } from './logger.js';
import { config } from './config.js';

interface ApiOptions extends RequestInit {
  retryCount?: number;
}

export async function callBlogApi(path: string, options: ApiOptions = {}): Promise<any> {
  const { retryCount = 2, ...fetchOptions } = options;
  const url = `${config.BLOG_API_URL.replace(/\/$/, '')}${path}`;
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Request-ID': crypto.randomUUID(),
    ...(config.BLOG_API_KEY && { Authorization: `Bearer ${config.BLOG_API_KEY}` }),
    ...(fetchOptions.headers as Record<string, string>),
  };

  for (let attempt = 0; attempt <= retryCount; attempt++) {
    try {
      const res = await fetch(url, { ...fetchOptions, headers });
      
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Backend ${res.status}: ${body.slice(0, 200)}`);
      }

      const contentType = res.headers.get('content-type');
      return contentType?.includes('application/json') ? await res.json() : null;
    } catch (err: any) {
      const isRetryable = err.code === 'ECONNRESET' || err.code === 'ETIMEDOUT' || err.message.includes('5');
      if (!isRetryable || attempt === retryCount) {
        logger.error({ err, url, attempt }, 'Blog API request failed');
        throw err;
      }
      const delay = Math.pow(2, attempt) * 500;
      logger.warn({ delay, attempt, url }, 'Retrying API call');
      await new Promise(res => setTimeout(res, delay));
    }
  }
  return null; // Unreachable, but satisfies TS
}
