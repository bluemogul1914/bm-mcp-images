FROM node:22-slim
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY index.mjs ./
RUN npm install -g supergateway
EXPOSE 3154
CMD ["supergateway", "--stdio", "node", "/app/index.mjs", "--port", "3154", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp"]
