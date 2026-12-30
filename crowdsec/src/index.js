#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import axios from "axios";

const CROWDSEC_URL = process.env.CROWDSEC_URL || "http://10.0.0.4:8083";
const CROWDSEC_API_KEY = process.env.CROWDSEC_API_KEY;

if (!CROWDSEC_API_KEY) {
  console.error("CROWDSEC_API_KEY environment variable is required");
  process.exit(1);
}

const api = axios.create({
  baseURL: CROWDSEC_URL,
  headers: { "X-Api-Key": CROWDSEC_API_KEY },
  timeout: 10000,
});

const server = new McpServer({
  name: "mcp-crowdsec",
  version: "1.0.0",
});

server.tool(
  "crowdsec_list_decisions",
  "List active IP decisions (blocked IPs) from CrowdSec",
  {
    ip: z.string().optional().describe("Filter by IP"),
    type: z.enum(["ban", "captcha"]).optional().describe("Filter by decision type"),
    scope: z.enum(["Ip", "Range", "Country"]).optional().describe("Filter by scope"),
  },
  async ({ ip, type, scope }) => {
    const params = {};
    if (ip) params.ip = ip;
    if (type) params.type = type;
    if (scope) params.scope = scope;
    const res = await api.get("/v1/decisions", { params });
    const decisions = res.data || [];
    return { content: [{ type: "text", text: JSON.stringify(decisions, null, 2) || "No decisions" }] };
  }
);

server.tool(
  "crowdsec_add_decision",
  "Add a decision to block an IP or range",
  {
    ip: z.string().describe("IP address or range to block"),
    duration: z.string().optional().describe("Duration e.g. '4h', '24h'").default("4h"),
    reason: z.string().optional().describe("Reason for the decision").default("Blocked by AI"),
  },
  async ({ ip, duration, reason }) => {
    const res = await api.post("/v1/decisions", {
      decisions: [{ ip, duration, reason }],
    });
    return { content: [{ type: "text", text: `Decision added for ${ip} (${duration})` }] };
  }
);

server.tool(
  "crowdsec_delete_decision",
  "Delete/remove a decision by ID",
  { id: z.number().describe("Decision ID to remove") },
  async ({ id }) => {
    await api.delete(`/v1/decisions/${id}`);
    return { content: [{ type: "text", text: `Decision ${id} deleted` }] };
  }
);

server.tool(
  "crowdsec_list_alerts",
  "List security alerts from CrowdSec",
  {
    limit: z.number().optional().default(20),
    ip: z.string().optional().describe("Filter by source IP"),
  },
  async ({ limit, ip }) => {
    const params = { limit };
    if (ip) params.ip = ip;
    const res = await api.get("/v1/alerts", { params });
    const alerts = res.data || [];
    return { content: [{ type: "text", text: JSON.stringify(alerts, null, 2) || "No alerts" }] };
  }
);

server.tool(
  "crowdsec_status",
  "Get CrowdSec system status and metrics",
  {},
  async () => {
    const res = await api.get("/v1/decisions", { params: { limit: 1 } });
    return { content: [{ type: "text", text: `CrowdSec API: connected. Active decisions: ${(res.data || []).length}` }] };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("CrowdSec MCP server running on stdio");
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});