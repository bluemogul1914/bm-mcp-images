# codebase-memory MCP — stdio child served over Streamable HTTP by bridge.mjs (supergateway dropped:
# it never relayed the child's JSON-RPC replies for `node <file>` children).
FROM node:22-slim
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
# bridge runtime deps
RUN npm install --no-save express @modelcontextprotocol/sdk
ENV PORT=3148
EXPOSE 3148
CMD ["node", "/app/bridge.mjs", "npx", "-y", "codebase-memory-mcp"]
