FROM node:22-slim
RUN npm install -g supergateway @davidfuchs/mcp-uptime-kuma
EXPOSE 3108
CMD ["supergateway", "--stdio", "mcp-uptime-kuma", "-t", "stdio", "--port", "3108", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp"]
