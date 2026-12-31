// mem0 MCP server — local bridge to Mem0 cloud (platform) memory API.
// Exposes add/search/list/update/delete. Speaks stdio; supergateway exposes it as streamable-http.
// Secret: MEM0_API_KEY from environment (loaded via systemd EnvironmentFile).
const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { ListToolsRequestSchema, CallToolRequestSchema } = require('@modelcontextprotocol/sdk/types.js');
const { z } = require('zod');

const API_KEY = process.env.MEM0_API_KEY || '';
const BASE = process.env.MEM0_BASE_URL || 'https://api.mem0.ai/v1';
const DEFAULT_USER = process.env.MEM0_USER_ID || 'tracey_williams';
const AGENT = process.env.MEM0_AGENT_ID || 'hermes';

if (!API_KEY) {
  process.stderr.write('ERROR: MEM0_API_KEY is required\n');
  process.exit(1);
}

async function api(method, path, body) {
  const resp = await fetch(BASE + path, {
    method,
    headers: {
      'Authorization': 'Token ' + API_KEY,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await resp.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (!resp.ok && resp.status >= 400 && !(resp.status === 200)) {
    if (resp.status === 401) return { error: 'ERROR (401): invalid mem0 API key' };
    // add is async: 200 with PENDING is success; don't error on non-2xx body shapes
    if (resp.status >= 400) return { error: `ERROR (${resp.status}): ${JSON.stringify(data)}` };
  }
  return data;
}

const server = new Server(
  { name: 'mem0-mcp', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'mem0_search',
      description:
        'Semantic search the user\'s long-term memories (mem0). Returns ranked relevant facts. Use before answering anything that may depend on known facts, preferences, people, projects, or past decisions. Vary the query and call several times for multi-part questions.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
          user_id: { type: 'string', description: 'User id (defaults to tracey_williams)' },
          top_k: { type: 'number', description: 'Max results (default 10)' },
        },
        required: ['query'],
      },
    },
    {
      name: 'mem0_add',
      description:
        'Store a durable fact/memory about the user, verbatim, into mem0 long-term memory. Call the moment the user states a lasting preference, decision, correction, or personal detail worth recalling later.',
      inputSchema: {
        type: 'object',
        properties: {
          content: { type: 'string', description: 'The fact/memory text to store' },
          user_id: { type: 'string' },
        },
        required: ['content'],
      },
    },
    {
      name: 'mem0_list',
      description: 'List all stored memories for a user.',
      inputSchema: { type: 'object', properties: { user_id: { type: 'string' } } },
    },
    {
      name: 'mem0_update',
      description: 'Replace the text of an existing memory by its id.',
      inputSchema: {
        type: 'object',
        properties: {
          memory_id: { type: 'string', description: 'Memory UUID to update' },
          text: { type: 'string', description: 'New text content' },
        },
        required: ['memory_id', 'text'],
      },
    },
    {
      name: 'mem0_delete',
      description: 'Delete a memory by its id.',
      inputSchema: {
        type: 'object',
        properties: { memory_id: { type: 'string', description: 'Memory UUID to delete' } },
        required: ['memory_id'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const uid = (args && args.user_id) || DEFAULT_USER;
  try {
    switch (name) {
      case 'mem0_search': {
        const r = await api('POST', '/memories/search/', {
          query: args.query, user_id: uid,
          top_k: args.top_k ?? 10,
        });
        if (r.error) return { content: [{ type: 'text', text: r.error }], isError: true };
        const list = Array.isArray(r.results) ? r.results : (Array.isArray(r) ? r : []);
        const out = list.map(m => {
          const mem = typeof m.memory === 'string' ? m.memory : JSON.stringify(m);
          return `- [${m.id || '?'}] ${mem}`;
        }).join('\n') || '(no memories found)';
        return { content: [{ type: 'text', text: out }] };
      }
      case 'mem0_add': {
        const r = await api('POST', '/memories/', {
          messages: [{ role: 'user', content: args.content }],
          user_id: uid, agent_id: AGENT,
        });
        if (r.error) return { content: [{ type: 'text', text: r.error }], isError: true };
        return { content: [{ type: 'text', text: `Memory queued: ${args.content} (${JSON.stringify(r.message || 'stored')})` }] };
      }
      case 'mem0_list': {
        const r = await api('GET', `/memories/?user_id=${encodeURIComponent(uid)}`);
        if (r.error) return { content: [{ type: 'text', text: r.error }], isError: true };
        const list = Array.isArray(r) ? r : (Array.isArray(r.results) ? r.results : []);
        const out = list.map(m => {
          const mem = (m.memory && m.memory.memory) || m.memory || JSON.stringify(m);
          return `- [${m.id || '?'}] ${mem}`;
        }).join('\n') || '(no memories stored)';
        return { content: [{ type: 'text', text: out }] };
      }
      case 'mem0_update': {
        const r = await api('PATCH', `/memories/${args.memory_id}/`, { text: args.text });
        if (r.error) return { content: [{ type: 'text', text: r.error }], isError: true };
        return { content: [{ type: 'text', text: `Updated memory ${args.memory_id}` }] };
      }
      case 'mem0_delete': {
        const r = await api('DELETE', `/memories/${args.memory_id}/`);
        if (r.error) return { content: [{ type: 'text', text: r.error }], isError: true };
        return { content: [{ type: 'text', text: `Deleted memory ${args.memory_id}` }] };
      }
      default:
        return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true };
    }
  } catch (e) {
    return { content: [{ type: 'text', text: `ERROR: ${e.message}` }], isError: true };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
main().catch((e) => { process.stderr.write(String(e) + '\n'); process.exit(1); });
