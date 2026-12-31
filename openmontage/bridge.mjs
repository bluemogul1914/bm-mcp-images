// Plain stdio <-> HTTP JSON-RPC bridge for MCP servers.
//
// History: supergateway never relayed child replies for `node <file>` children (it held the
// connection open emitting keepalive frames). The SDK StreamableHTTPServerTransport is built for
// hosting an MCP *server* object, not for proxying an arbitrary child, and rejects repeat
// initialize calls on a shared instance. So: no framework glue, just correlate JSON-RPC by id.
//
// Usage: node bridge.mjs node /app/index.js
// Env:   PORT (required), MCP_PATH (/mcp), RPC_TIMEOUT_MS (60000)
//
// Serves POST <MCP_PATH> returning application/json (no SSE), plus GET /health -> 200.
import express from 'express';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PORT || 3000);
const MCP_PATH = process.env.MCP_PATH || '/mcp';
const TIMEOUT = Number(process.env.RPC_TIMEOUT_MS || 60000);
const cmd = process.argv.slice(2);
if (!cmd.length) {
  console.error('[bridge] no child command given');
  process.exit(1);
}

let child = null;
const pending = new Map(); // id -> {resolve, reject, timer}

function settle(id, msg) {
  const p = pending.get(id);
  if (!p) return;
  pending.delete(id);
  clearTimeout(p.timer);
  p.resolve(msg);
}

function startChild() {
  child = spawn(cmd[0], cmd.slice(1), { stdio: ['pipe', 'pipe', 'pipe'] });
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
        console.error('[bridge] non-JSON stdout from child:', line.slice(0, 200));
        continue;
      }
      settle(msg.id, msg);
    }
  });

  child.stderr.on('data', (d) => console.error('[child]', d.trim().slice(0, 400)));

  child.on('exit', (code, sig) => {
    console.error(`[bridge] child exited code=${code} sig=${sig}; restarting in 1s`);
    for (const [id, p] of pending) {
      clearTimeout(p.timer);
      p.reject(new Error('child exited'));
      pending.delete(id);
    }
    setTimeout(startChild, 1000);
  });
}

function send(msg) {
  return new Promise((resolve, reject) => {
    if (!child || !child.stdin.writable) return reject(new Error('child stdin closed'));
    if (msg.id === undefined || msg.id === null) {
      child.stdin.write(JSON.stringify(msg) + '\n'); // notification: no reply expected
      return resolve(null);
    }
    const timer = setTimeout(() => {
      pending.delete(msg.id);
      reject(new Error(`timeout after ${TIMEOUT}ms waiting for id=${msg.id}`));
    }, TIMEOUT);
    pending.set(msg.id, { resolve, reject, timer });
    child.stdin.write(JSON.stringify(msg) + '\n');
  });
}

const app = express();
app.use(express.json({ limit: '16mb' }));

app.get('/health', (_req, res) =>
  res.status(200).json({ status: 'ok', child: cmd.join(' '), pending: pending.size })
);
app.get('/ready', (_req, res) => res.status(200).json({ status: 'ready' }));

app.post(MCP_PATH, async (req, res) => {
  const body = req.body;
  const batch = Array.isArray(body) ? body : [body];
  try {
    const replies = [];
    for (const msg of batch) {
      const reply = await send(msg);
      if (reply) replies.push(reply);
    }
    if (!replies.length) return res.status(202).end(); // notifications only
    res.set('Content-Type', 'application/json');
    return res.status(200).json(Array.isArray(body) ? replies : replies[0]);
  } catch (e) {
    console.error('[bridge] rpc failed:', String(e).slice(0, 300));
    return res.status(200).json({
      jsonrpc: '2.0',
      id: batch[0]?.id ?? null,
      error: { code: -32000, message: String(e.message || e).slice(0, 200) },
    });
  }
});

app.listen(PORT, '0.0.0.0', () => console.log(`[bridge] ${cmd.join(' ')} -> 0.0.0.0:${PORT}${MCP_PATH}`));
startChild();
