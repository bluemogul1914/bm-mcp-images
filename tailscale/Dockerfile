FROM node:22-slim
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
RUN npm install -g supergateway
WORKDIR /app
COPY tailscale-mcp-server.js ./server.js
EXPOSE 3130
CMD ["supergateway", "--stdio", "node", "/app/server.js", "--port", "3130", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp"]
