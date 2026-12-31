#!/usr/bin/env node
/**
 * mission-control-mcp — exposes Mission Control (mission-control.bluemogul.us)
 * to Blue Mogul AI (LibreChat) as MCP tools, over a straight REST bridge.
 *
 * Backs the full Paperclip-replacement surface: task queue, delegation,
 * dependencies, approval gates, budgets, goals, audit trail (history).
 *
 * Env required: MC_URL, MC_AUTH_TOKEN
 * Run under supergateway to expose as streamable HTTP (see systemd unit).
 */
'use strict';

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');

const MC_URL = process.env.MC_URL;
const MC_TOKEN = process.env.MC_AUTH_TOKEN;
if (!MC_URL || !MC_TOKEN) {
  console.error('mission-control-mcp: MC_URL and MC_AUTH_TOKEN are required');
  process.exit(1);
}

/* ---------- tiny REST client ---------- */
async function api(verb, path, body) {
  const headers = { 'x-mc-token': MC_TOKEN };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(MC_URL + path, {
      method: verb,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    return { ok: false, status: 0, error: 'network_error: ' + e.message };
  }
  const text = await res.text();
  if (!res.ok) {
    let detail = text;
    try { detail = JSON.parse(text).error || text; } catch { /* keep raw */ }
    return { ok: false, status: res.status, error: detail };
  }
  try { return { ok: true, status: res.status, data: JSON.parse(text) }; }
  catch { return { ok: true, status: res.status, text }; }
}

function okText(data) {
  return { content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] };
}
function errText(e) {
  return { content: [{ type: 'text', text: 'ERROR (' + (e.status || '?') + '): ' + (e.error || JSON.stringify(e)) }] };
}

const nav = (results) => ({ content: [{ type: 'text', text: JSON.stringify(results, null, 2) }] });

/* ---------- server ---------- */
const server = new McpServer({ name: 'mission-control', version: '1.0.0' });

server.registerTool('mc_board', {
  title: 'Mission Control board',
  description: 'Full current board: unassigned / assigned / in progress / blocked / pending-approval / done tasks with assignee.',
  inputSchema: {},
}, async () => {
  const r = await api('GET', '/api/board');
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_goals', {
  title: 'Goals tree',
  description: 'Hierarchical goals (North Star, milestones, service lines) with progress toward targets.',
  inputSchema: {},
}, async () => {
  const r = await api('GET', '/api/goals');
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_current_focus', {
  title: 'Current mission focus',
  description: 'The single nearest unmet milestone the fleet should be working toward.',
  inputSchema: {},
}, async () => {
  const r = await api('GET', '/api/goals/current-focus');
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_goal_tasks', {
  title: 'Tasks serving a goal',
  description: 'List tasks linked to a goal id.',
  inputSchema: { goal_id: z.number() },
}, async (a) => {
  const r = await api('GET', `/api/goals/${a.goal_id}/tasks`);
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_unassigned', {
  title: 'Unassigned tasks',
  description: 'Tasks waiting for ARIA to route, or for an agent to pick up.',
  inputSchema: {},
}, async () => {
  const r = await api('GET', '/api/tasks/unassigned');
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_mine', {
  title: 'Agent workload',
  description: 'Tasks claimed by an agent (status filter).',
  inputSchema: { agent: z.string(), status: z.string().optional() },
}, async (a) => {
  const r = await api('GET', `/api/tasks/mine/${a.agent}?status=${a.status || 'assigned'}`);
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_pending_approval', {
  title: 'Pending approvals',
  description: 'Tasks in pending_approval waiting for Tracey to approve or reject.',
  inputSchema: {},
}, async () => {
  const r = await api('GET', '/api/tasks/pending-approval');
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_stale', {
  title: 'Stale tasks',
  description: 'Tasks stuck in a status for over N minutes (default 60).',
  inputSchema: { minutes: z.number().optional() },
}, async (a) => {
  const r = await api('GET', `/api/tasks/stale?minutes=${a.minutes || 60}`);
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_history', {
  title: 'Task history',
  description: 'Full audit trail of a task id — every state transition, who did it, and the evidence text.',
  inputSchema: { task_id: z.number() },
}, async (a) => {
  const r = await api('GET', `/api/tasks/${a.task_id}/history`);
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_budgets', {
  title: 'Agent budgets',
  description: 'Monthly spend caps and standing spend per agent.',
  inputSchema: {},
}, async () => {
  const r = await api('GET', '/api/budgets');
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_create', {
  title: 'Create task',
  description: 'Create a Mission Control task. High-stakes work should set requires_approval=true so it cannot reach done until approved.',
  inputSchema: {
    title: z.string(),
    description: z.string().optional(),
    channel: z.string().optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    assignee: z.string().optional(),
    depends_on: z.string().optional(),
    requires_approval: z.boolean().optional(),
    goal_id: z.number().optional(),
    created_by: z.string().optional(),
  },
}, async (a) => {
  const body = {
    title: a.title,
    description: a.description || '',
    channel: a.channel || '#ops',
    priority: a.priority || 'medium',
    assignee: a.assignee || '',
    depends_on: (a.depends_on || '')
      .split(/[,\s]+/).map(Number).filter(Number.isInteger),
    created_by: a.created_by || 'ARIA',
    requires_approval: a.requires_approval || false,
    goal_id: a.goal_id || null,
  };
  const r = await api('POST', '/api/tasks', body);
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_assign', {
  title: 'Assign task',
  description: 'Assign (or reassign) a task id to an agent.',
  inputSchema: { task_id: z.number(), assignee: z.string() },
}, async (a) => {
  const r = await api('POST', `/api/tasks/${a.task_id}/assign`, { assignee: a.assignee, agent_name: 'ARIA' });
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_start', {
  title: 'Start task',
  description: 'Claim and start a task (atomic checkout — a concurrent claim loses).',
  inputSchema: { task_id: z.number(), agent_name: z.string() },
}, async (a) => {
  const r = await api('POST', `/api/tasks/${a.task_id}/start`, { agent_name: a.agent_name });
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_complete', {
  title: 'Complete task',
  description: 'Complete a task with evidence (free-form but required). Approval-gated tasks land in pending_approval instead of done.',
  inputSchema: { task_id: z.number(), agent_name: z.string(), evidence: z.string() },
}, async (a) => {
  const r = await api('POST', `/api/tasks/${a.task_id}/complete`, { agent_name: a.agent_name, evidence: a.evidence });
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_block', {
  title: 'Block task',
  description: 'Mark a task blocked with a reason.',
  inputSchema: { task_id: z.number(), agent_name: z.string(), reason: z.string() },
}, async (a) => {
  const r = await api('POST', `/api/tasks/${a.task_id}/block`, { agent_name: a.agent_name, reason: a.reason });
  return r.ok ? nav({ ok: true, message: 'task blocked' }) : errText(r);
});

server.registerTool('mc_approve', {
  title: 'Approve task',
  description: 'Approve a pending_approval task (Tracey or a delegate).',
  inputSchema: { task_id: z.number(), approver: z.string().optional() },
}, async (a) => {
  const r = await api('POST', `/api/tasks/${a.task_id}/approve`, { approver: a.approver || 'tracey' });
  return r.ok ? nav({ ok: true, message: 'task approved' }) : errText(r);
});

server.registerTool('mc_reject', {
  title: 'Reject task',
  description: 'Reject a pending-approval task back to the assignee with a reason.',
  inputSchema: { task_id: z.number(), reason: z.string(), approver: z.string().optional() },
}, async (a) => {
  const r = await api('POST', `/api/tasks/${a.task_id}/reject`, { reason: a.reason, approver: a.approver || 'tracey' });
  return r.ok ? nav({ ok: true, message: 'task rejected' }) : errText(r);
});

server.registerTool('mc_snapshot', {
  title: 'Report goal progress',
  description: 'Report a real metric value against a goal (e.g. current MRR).',
  inputSchema: { goal_id: z.number(), value: z.number(), recorded_by: z.string().optional(), note: z.string().optional() },
}, async (a) => {
  const r = await api('POST', `/api/goals/${a.goal_id}/snapshot`, {
    value: a.value,
    recorded_by: a.recorded_by || process.env.HERMES_PROFILE || 'ai',
    note: a.note || '',
  });
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_cost', {
  title: 'Log agent cost',
  description: 'Record actual spend against an agent budget.',
  inputSchema: {
    agent_name: z.string(),
    amount_usd: z.number(),
    task_id: z.number().optional(),
    source: z.string().optional(),
    note: z.string().optional(),
  },
}, async (a) => {
  const r = await api('POST', '/api/costs', {
    agent_name: a.agent_name,
    amount_usd: a.amount_usd,
    task_id: a.task_id,
    source: a.source || 'manual',
    note: a.note || '',
  });
  return r.ok ? nav(r.data) : errText(r);
});

server.registerTool('mc_set_cap', {
  title: 'Set agent monthly cap',
  description: 'Set/adjust an agent monthly budget cap in USD.',
  inputSchema: { agent_name: z.string(), amount_usd: z.number() },
}, async (a) => {
  const r = await api('POST', `/api/budgets/${a.agent_name}/cap`, { monthly_cap_usd: a.amount_usd });
  return r.ok ? nav(r.data) : errText(r);
});

/* ---------- boot ---------- */
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport).catch((e) => { console.error('MCP connect failed:', e); process.exit(1); });
}
main();