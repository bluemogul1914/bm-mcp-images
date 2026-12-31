FROM node:22-slim
# curl is needed for container-level healthchecks
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
RUN npm install -g supergateway codebase-memory-mcp
EXPOSE 3148
CMD ["supergateway", "--stdio", "npx", "-y", "codebase-memory-mcp", "--port", "3148", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp", "--cors"]
