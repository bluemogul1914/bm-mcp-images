FROM mcr.microsoft.com/playwright/mcp:latest
# upstream entrypoint runs the CLI in stdio mode; force HTTP transport + flags
CMD ["--port", "8931", "--host", "0.0.0.0", "--headless", "--isolated", "--no-sandbox"]
EXPOSE 8931
