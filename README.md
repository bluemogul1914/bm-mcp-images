# bm-mcp-images

One Dockerfile per MCP server so every service can be deployed and tracked in Coolify.

**Why:** Coolify 4.7.13 cannot pass a start command to a bare Docker-image application (`start_command` is ignored; `Cmd` stays null), and the API exposes no compose-creation endpoint. Building from git bakes the correct `CMD` into the image, which is the only path that works for stdio MCP servers wrapped by supergateway.

## Layout

| Directory | Service | Port | Source |
|---|---|---|---|
| `playwright/` | Playwright MCP | 8931 | upstream image + CMD flags |
| `grafana/` | Grafana MCP | 3109 | upstream image + CMD flags |
| `n8n/` | n8n MCP | 3114 | npm `n8n-mcp` via supergateway |
| `codebase-memory/` | Codebase Memory MCP | 3148 | npm via supergateway |
| `uptime-kuma/` | Uptime Kuma MCP | 3108 | npm via supergateway |
| `crowdsec/` | CrowdSec MCP | 3128 | local source (vendored) |
| `vault/` | Vault MCP | 3129 | local source (vendored) |
| `agency-agents/` | Agency Agents MCP | 3170 | local source (vendored) |

## Deploying in Coolify

Application type **Public Repository** → `https://github.com/bluemogul1914/bm-mcp-images` →
Build pack **Dockerfile** → **Base directory** `/<service>` → Port exposes = the port above →
project `bm-internal` (or `bm-security` for crowdsec/prometheus/grafana).

Secrets never live in this repo. They are set as environment variables in Coolify.

## Adding a service

Create `<service>/Dockerfile` with the server command as `CMD`, add a row to the table, open a PR.
