# GitHub MCP (npm @modelcontextprotocol/server-github)
FROM node:22-slim
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY . .
RUN npm install -g supergateway
EXPOSE 3136
CMD ["supergateway", "--stdio", "node", "./node_modules/@modelcontextprotocol/server-github/dist/index.js", "--port", "3136", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp", "--cors"]
