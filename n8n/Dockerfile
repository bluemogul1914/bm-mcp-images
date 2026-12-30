FROM node:22-slim
RUN npm install -g supergateway n8n-mcp
ENV N8N_MCP_PORT=3114
EXPOSE 3114
CMD ["supergateway", "--stdio", "n8n-mcp", "--port", "3114", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp", "--cors"]
