FROM node:22-slim
# curl is needed for container-level healthchecks
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
RUN npm install -g supergateway @davidfuchs/mcp-uptime-kuma
EXPOSE 3108
CMD ["supergateway", "--stdio", "mcp-uptime-kuma", "-t", "stdio", "--port", "3108", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp"]
