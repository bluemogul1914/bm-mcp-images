FROM node:22-slim
RUN npm install -g supergateway codebase-memory-mcp
EXPOSE 3148
CMD ["supergateway", "--stdio", "npx", "-y", "codebase-memory-mcp", "--port", "3148", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp", "--cors"]
