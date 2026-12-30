FROM node:22-slim
WORKDIR /app
COPY crowdsec/package.json crowdsec/package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY crowdsec/ ./
RUN npm install -g supergateway
EXPOSE 3128
CMD ["supergateway", "--stdio", "node", "src/index.js", "--port", "3128", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp"]
