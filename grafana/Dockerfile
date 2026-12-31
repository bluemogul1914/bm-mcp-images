FROM grafana/mcp-grafana:latest
# curl is needed for container-level healthchecks
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
# binary is the image entrypoint; pass streamable-http flags
CMD ["-transport", "streamable-http", "-address", "0.0.0.0:3109", "-endpoint-path", "/mcp", "-allowed-origins", "*", "-allowed-hosts", "*"]
EXPOSE 3109
