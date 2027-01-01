# Coolify MCP — Model Context Protocol server for the Coolify v4 API.
# Native HTTP transport (no stdio bridge needed): MCP_TRANSPORT=http.
# Runs read-only by default (COOLIFY_OPERATION_MODE=read-only) — the agent can inspect and plan,
# and any write has to be a deliberate change to that env var.
FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl && rm -rf /var/lib/apt/lists/*

# pinned: reproducible builds; bump deliberately
RUN npm install -g @imhecateq/mcp-coolify@1.0.1

ENV MCP_TRANSPORT=http \
    MCP_HTTP_HOST=0.0.0.0 \
    MCP_HTTP_PORT=3000 \
    COOLIFY_OPERATION_MODE=read-only \
    NODE_ENV=production

EXPOSE 3000

# MCP answers a bodyless POST /mcp with 415; any HTTP answer proves the listener is up
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD curl -fsS -o /dev/null -X POST -H 'Content-Type: application/json' -d '{}' http://127.0.0.1:3000/mcp \
      || [ $? -eq 22 ]

CMD ["mcp-coolify"]
