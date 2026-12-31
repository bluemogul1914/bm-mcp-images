# tailscale MCP — stdio child served over Streamable HTTP by bridge.mjs (supergateway dropped:
# it never relayed the child's JSON-RPC replies for `node <file>` children).
FROM node:22-slim
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
# bridge runtime deps
RUN npm install --no-save express ipaddr.js dotenv axios @modelcontextprotocol/sdk
ENV PORT=3130
EXPOSE 3130
CMD ["node", "/app/bridge.mjs", "node", "/app/tailscale-mcp-server.js"]
