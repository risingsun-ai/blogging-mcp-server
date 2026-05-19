import express from 'express';
import { createServer } from 'http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamable-http.js';
import pinoHttp from 'pino-http';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { logger } from './logger.js';
import { createMcpServer } from './mcp-server.js';

const app = express();
const httpServer = createServer(app);

// 🛡️ Security & Middleware
app.use(helmet());
app.use(cors({ origin: config.CORS_ORIGINS.split(','), methods: ['GET', 'POST', 'DELETE'] }));
app.use(pinoHttp({ logger }));
app.use(express.json());

// ⏱️ Rate Limiting (MCP endpoints only)
const mcpLimiter = rateLimit({
  windowMs: config.RATE_LIMIT_WINDOW_MS,
  max: config.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many MCP requests. Please slow down.' }
});

// 🤖 MCP Server Initialization
const mcpServer = createMcpServer();
const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: undefined, // Stateless mode (recommended for scale)
});

// Mount MCP routes
app.post('/mcp', mcpLimiter, async (req, res) => {
  logger.debug({ path: '/mcp', method: 'POST' }, 'MCP request received');
  await transport.handleRequest(req, res);
});

app.get('/mcp', async (req, res) => {
  await transport.handleRequest(req, res);
});

app.delete('/mcp', async (req, res) => {
  await transport.handleRequest(req, res);
});

// 🏥 Healthcheck
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// 🚀 Start & Graceful Shutdown
async function start() {
  await mcpServer.connect(transport);
  
  httpServer.listen(config.PORT, () => {
    logger.info({ port: config.PORT, env: config.NODE_ENV }, '🟢 MCP Server listening');
  });

  const shutdown = (signal: string) => {
    logger.warn({ signal }, '🔴 Shutting down gracefully...');
    httpServer.close(async () => {
      await mcpServer.close();
      logger.info('✅ MCP transport closed');
      process.exit(0);
    });
    // Force exit after 10s
    setTimeout(() => process.exit(1), 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch(err => {
  logger.fatal(err, '💥 Failed to start MCP server');
  process.exit(1);
});
