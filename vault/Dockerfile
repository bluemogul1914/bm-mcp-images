FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY src ./src
RUN npm install -g supergateway
EXPOSE 3129
CMD ["supergateway", "--stdio", "node", "src/index.js", "--port", "3129", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp"]
