# mem0 MCP — stdio child served over Streamable HTTP by bridge.mjs (supergateway dropped:
# it never relayed the child's JSON-RPC replies for `node <file>` children).
FROM node:22-slim
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY . .
# bridge runtime deps
RUN npm install --no-save express zod-to-json-schema @modelcontextprotocol/sdk
ENV PORT=3160
EXPOSE 3160
CMD ["node", "/app/bridge.mjs", "node", "index.js"]
