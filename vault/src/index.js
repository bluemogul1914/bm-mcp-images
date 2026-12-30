#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import axios from "axios";

const VAULT_ADDR = process.env.VAULT_ADDR || "http://localhost:8200";
const VAULT_TOKEN = process.env.VAULT_TOKEN;
const VAULT_MOUNT = process.env.VAULT_MOUNT || "secret";

if (!VAULT_TOKEN) {
  console.error("VAULT_TOKEN environment variable is required");
  process.exit(1);
}

const vault = axios.create({
  baseURL: VAULT_ADDR + "/v1",
  headers: { "X-Vault-Token": VAULT_TOKEN },
  timeout: 10000,
});

const server = new McpServer({
  name: "mcp-vault",
  version: "1.0.0",
});

// --- Tool: vault_status ---
server.tool(
  "vault_status",
  "Get Vault cluster status",
  {},
  async () => {
    const res = await vault.get("/sys/seal-status");
    return { content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
  }
);

// --- Tool: vault_read_secret ---
server.tool(
  "vault_read_secret",
  "Read a secret from Vault KV store",
  { path: z.string().describe("Full path to the secret (e.g. 'myapp/database')") },
  async ({ path }) => {
    const res = await vault.get(`/${VAULT_MOUNT}/data/${path}`);
    const data = res.data.data?.data || res.data.data;
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);

// --- Tool: vault_write_secret ---
server.tool(
  "vault_write_secret",
  "Write or update a secret in Vault KV store",
  {
    path: z.string().describe("Path to write the secret to (e.g. 'myapp/database')"),
    data: z.any().describe("Key-value pairs to store"),
  },
  async ({ path, data }) => {
    await vault.post(`/${VAULT_MOUNT}/data/${path}`, { data });
    return { content: [{ type: "text", text: `Secret written to ${path}` }] };
  }
);

// --- Tool: vault_list_secrets ---
server.tool(
  "vault_list_secrets",
  "List secrets at a given path",
  { path: z.string().describe("Path to list (e.g. 'myapp/' or '' for root)") },
  async ({ path }) => {
    const res = await vault({
      method: "LIST",
      url: `/${VAULT_MOUNT}/metadata/${path}`,
    });
    const keys = res.data.data?.keys || [];
    return { content: [{ type: "text", text: keys.join("\n") || "(empty)" }] };
  }
);

// --- Tool: vault_delete_secret ---
server.tool(
  "vault_delete_secret",
  "Delete a secret permanently from Vault KV store",
  { path: z.string().describe("Path of the secret to delete") },
  async ({ path }) => {
    await vault.delete(`/${VAULT_MOUNT}/data/${path}`);
    return { content: [{ type: "text", text: `Secret deleted: ${path}` }] };
  }
);

// --- Tool: vault_create_token ---
server.tool(
  "vault_create_token",
  "Create a new Vault token with optional policies and TTL",
  {
    policies: z.array(z.string()).optional().describe("Policies to attach"),
    ttl: z.string().optional().describe("TTL e.g. '1h', '24h'").default("1h"),
  },
  async ({ policies, ttl }) => {
    const res = await vault.post("/auth/token/create", {
      policies: policies || [],
      ttl: ttl || "1h",
    });
    return {
      content: [{
        type: "text",
        text: `Token: ${res.data.auth.client_token}\nPolicies: ${res.data.auth.policies}\nTTL: ${res.data.auth.lease_duration}s`,
      }],
    };
  }
);

// --- Run ---
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Vault MCP server running on stdio");
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});