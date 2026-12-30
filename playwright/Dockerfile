FROM mcr.microsoft.com/playwright/mcp:latest
# upstream entrypoint runs the CLI in stdio mode; force HTTP transport + flags.
# --allowed-hosts is required because the MCP server rejects any Host it was not told about.
CMD ["--port", "8931", "--host", "0.0.0.0", "--headless", "--isolated", "--no-sandbox", "--allowed-hosts", "*", "--allowed-origins", "*"]
EXPOSE 8931
