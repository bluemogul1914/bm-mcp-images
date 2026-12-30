FROM node:22-slim
WORKDIR /app
COPY agency-agents/package.json agency-agents/package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY agency-agents/ ./
RUN npm install -g supergateway
EXPOSE 3170
CMD ["supergateway", "--stdio", "node", "index.js", "--port", "3170", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp", "--cors"]
