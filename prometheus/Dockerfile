FROM node:22-slim
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
# public npm package (idanfishman/prometheus-mcp), pinned to the version running on hills-02
RUN npm install -g prometheus-mcp@1.1.3
EXPOSE 3120
# native HTTP transport: it serves /mcp plus real /healthy and /ready endpoints
CMD ["prometheus-mcp", "http", "--port", "3120"]
