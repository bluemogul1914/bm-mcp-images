# coolify MCP — stdio child served over Streamable HTTP by bridge.mjs.
#
# The native-HTTP build (@imhecateq/mcp-coolify) booted and answered /healthz, but every MCP
# `initialize` returned 500 from inside the container, so it was replaced by this stdio server
# behind the bridge the other 13 services here already use.
FROM node:22-slim
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY bridge.mjs /app/bridge.mjs
# stdio MCP server (full Coolify v4 API coverage); bridge runtime deps
RUN npm install -g coolify-mcp-server@4.1.1 \
 && npm install --no-save express @modelcontextprotocol/sdk
ENV PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/health > /dev/null || exit 1
CMD ["node", "/app/bridge.mjs", "mcp-coolify-server"]
