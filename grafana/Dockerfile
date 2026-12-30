FROM grafana/mcp-grafana:latest
# binary is the image entrypoint; pass streamable-http flags
CMD ["-transport", "streamable-http", "-address", "0.0.0.0:3109", "-endpoint-path", "/mcp", "-allowed-origins", "*", "-allowed-hosts", "*"]
EXPOSE 3109
