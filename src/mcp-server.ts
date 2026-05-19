import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { callBlogApi } from './api-client.js';
import { config } from './config.js';
import { logger } from './logger.js';

export function createMcpServer() {
  const server = new McpServer({
    name: config.MCP_NAME,
    version: config.MCP_VERSION,
  });

  // Helper: Standardize responses for LLM consumption
  const respond = (data: any) => ({
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }]
  });

  const errorRespond = (msg: string) => ({
    content: [{ type: 'text' as const, text: `❌ Error: ${msg}` }]
  });

  // 📖 LIST POSTS
  server.tool('list_posts', 
    'Search & list blog posts. ALWAYS use pagination. Return includes total, page, limit, and items array.',
    {
      query: z.string().optional().describe('Full-text search in title/content'),
      tag: z.string().optional().describe('Filter by exact tag slug'),
      limit: z.number().int().min(1).max(50).default(10),
      page: z.number().int().min(1).default(1),
    },
    async ({ query, tag, limit, page }) => {
      try {
        const params = new URLSearchParams({
          limit: String(limit), page: String(page),
          ...(query && { q: query }), ...(tag && { tag })
        });
        const data = await callBlogApi(`/posts?${params}`);
        logger.info({ tool: 'list_posts', page, limit }, 'Tool executed');
        return respond(data);
      } catch (e: any) { return errorRespond(e.message); }
    }
  );

  // 📄 GET POST
  server.tool('get_post',
    'Fetch a single blog post by ID',
    { postId: z.string().uuid() },
    async ({ postId }) => {
      try {
        const data = await callBlogApi(`/posts/${postId}`);
        return respond(data);
      } catch (e: any) { return errorRespond(e.message); }
    }
  );

  // ✍️ CREATE POST
  server.tool('create_post',
    'Create a new blog post. Returns created post with ID & slug.',
    {
      title: z.string().min(1).max(200),
      content: z.string().min(1),
      tags: z.array(z.string()).optional(),
      published: z.boolean().default(false),
      slug: z.string().optional(),
    },
    async (args) => {
      try {
        const data = await callBlogApi('/posts', { method: 'POST', body: JSON.stringify(args) });
        return respond(data);
      } catch (e: any) { return errorRespond(e.message); }
    }
  );

  // ✏️ UPDATE POST
  server.tool('update_post',
    'Partially update a post. Only send fields to change.',
    {
      postId: z.string().uuid(),
      title: z.string().min(1).max(200).optional(),
      content: z.string().min(1).optional(),
      tags: z.array(z.string()).optional(),
      published: z.boolean().optional(),
    },
    async ({ postId, ...fields }) => {
      try {
        const data = await callBlogApi(`/posts/${postId}`, { method: 'PATCH', body: JSON.stringify(fields) });
        return respond(data);
      } catch (e: any) { return errorRespond(e.message); }
    }
  );

  // 🗑️ DELETE POST
  server.tool('delete_post',
    'Permanently delete a post. Requires confirmation ID.',
    { postId: z.string().uuid() },
    async ({ postId }) => {
      try {
        await callBlogApi(`/posts/${postId}`, { method: 'DELETE' });
        return respond({ success: true, message: `Post ${postId} deleted` });
      } catch (e: any) { return errorRespond(e.message); }
    }
  );

  return server;
}
