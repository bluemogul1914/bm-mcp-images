FROM node:22-slim
# curl is needed for container-level healthchecks
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY . .
RUN npm install -g supergateway
EXPOSE 3170
CMD ["supergateway", "--stdio", "node", "index.js", "--port", "3170", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp", "--cors"]
