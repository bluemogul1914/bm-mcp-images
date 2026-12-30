FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY . .
RUN npm install -g supergateway
EXPOSE 3170
CMD ["supergateway", "--stdio", "node", "index.js", "--port", "3170", "--streamableHttpPath", "/mcp", "--outputTransport", "streamableHttp", "--cors"]
