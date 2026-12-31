// Minimal stdio <-> Streamable HTTP bridge.
//
// Replaces supergateway, which silently swallowed child responses for every service whose
// child was launched as `node <file>` (it kept the HTTP connection open, emitted keepalive
// frames, and never relayed the JSON-RPC reply). Children launched as a plain binary worked,
// which is why the failure looked random across the fleet.
//
// Usage:  node bridge.mjs node /app/index.js
// Env:    PORT (required)   MCP_PATH (default /mcp)
//
// Exposes POST <MCP_PATH> for JSON-RPC and GET /health for container healthchecks
// (a real 200, so no more treating 415 as "healthy").
import express from 'express';
import { spawn } from 'node:child_process';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

const PORT = Number(process.env.PORT || 3000);
const MCP_PATH = process.env.MCP_PATH || '/mcp';
const cmd = process.argv.slice(2);
if (!cmd.length) {
  console.error('[bridge] no child command given');
  process.exit(1);
}

let childRef = null;

function startChild() {
  const child = spawn(cmd[0], cmd.slice(1), { stdio: ['pipe', 'pipe', 'pipe'] });
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  let buf = '';

  child.stdout.on('data', (chunk) => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        console.error('[bridge] non-JSON on child stdout:', line.slice(0, 200));
        continue;
      }
      transport.send(msg).catch((e) => console.error('[bridge] send failed:', String(e).slice(0, 200)));
    }
  });

  child.stderr.on('data', (d) => console.error('[child]', d.trim().slice(0, 400)));

  child.on('exit', (code, sig) => {
    console.error(`[bridge] child exited code=${code} sig=${sig}; restarting in 1s`);
    setTimeout(() => { childRef = startChild(); }, 1000);
  });

  return child;
}

const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: undefined, // stateless
  enableJsonResponse: true,
});

transport.onmessage = (msg) => {
  if (!childRef || !childRef.stdin.writable) {
    console.error('[bridge] child stdin not writable, dropping message');
    return;
  }
  childRef.stdin.write(JSON.stringify(msg) + '\n');
};

const app = express();
app.use(express.json({ limit: '8mb' }));

app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', child: cmd.join(' ') }));
app.get('/ready', (_req, res) => res.status(200).json({ status: 'ready' }));

app.post(MCP_PATH, async (req, res) => {
  try {
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error('[bridge] handleRequest failed:', String(e).slice(0, 300));
    if (!res.headersSent) res.status(500).json({ error: 'bridge failure' });
  }
});

app.listen(PORT, '0.0.0.0', () => console.log(`[bridge] ${cmd.join(' ')} -> 0.0.0.0:${PORT}${MCP_PATH}`));

childRef = startChild();
