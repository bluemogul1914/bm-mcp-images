FROM node:22-slim
# curl is needed for container-level healthchecks
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY src ./src
RUN npm install -g supergateway
EXPOSE 3129
CMD ["supergateway", "--stdio", "node", "src/index.js", "--port", "3129", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp"]
