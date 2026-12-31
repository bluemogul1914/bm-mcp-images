const fs = require("fs");
// Send MCP over stdio to the humanizer server and print the humanize result.
const lines = [
  JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "p", version: "1" } } }),
  JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
  JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "humanize", arguments: { text: "Additionally, it is important to note that the team's innovative, data-driven approach serves as a testament to their unwavering commitment to excellence, fostering a collaborative landscape that underscores significant growth and sets the stage for future success." } } }),
];
const { spawn } = require("child_process");
const sp = spawn("node", ["index.mjs"], { cwd: "/opt/humanizer-mcp", env: { ...process.env } });
sp.stdout.on("data", (d) => process.stdout.write(d));
sp.stderr.on("data", (d) => process.stderr.write("E:" + d));
sp.on("close", () => process.exit(0));
const s = sp.stdin;
s.write(lines[0] + "\n");
setTimeout(() => { s.write(lines[1] + "\n"); }, 300);
setTimeout(() => { s.write(lines[2] + "\n"); }, 600);
setTimeout(() => sp.kill(), 60000);