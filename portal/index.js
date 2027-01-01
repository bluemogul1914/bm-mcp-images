#!/usr/bin/env node
/**
 * portal-mcp — exposes Blue Mogul Suite (portal.bluemogul.us) data
 * to BM AI (LibreChat) as MCP tools.
 *
 * Reads directly from the portal's Neon Postgres (env: PORTAL_DATABASE_URL).
 * Write tools (create_ticket, create_invoice, update_lead_status) are gated
 * by PORTAL_MCP_WRITE_ENABLED=true — default OFF for safety.
 *
 * Tools: portal_list_leads, portal_search_leads, portal_list_clients,
 *        portal_search_clients, portal_list_tickets, portal_list_invoices,
 *        portal_dashboard, portal_create_ticket, portal_create_invoice,
 *        portal_update_lead_status
 *
 * Run under supergateway to expose as streamable HTTP (see systemd unit).
 */
'use strict';

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const { Pool } = require('pg');

const DSN = process.env.PORTAL_DATABASE_URL;
if (!DSN) {
  console.error('portal-mcp: PORTAL_DATABASE_URL is required');
  process.exit(1);
}

const WRITE_ENABLED = process.env.PORTAL_MCP_WRITE_ENABLED === 'true';

const pool = new Pool({ connectionString: DSN, ssl: { rejectUnauthorized: false } });

const server = new McpServer({
  name: 'portal-leads',
  version: '2.0.0',
});

function ok(data) {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}
async function q(sql, params = []) {
  const r = await pool.query(sql, params);
  return r.rows;
}

function requireWrite() {
  if (!WRITE_ENABLED) {
    throw new Error('Write operations are disabled. Set PORTAL_MCP_WRITE_ENABLED=true to enable.');
  }
}

/* ---- Leads (crm_leads) ---- */
server.registerTool('portal_list_leads', {
  title: 'Portal leads',
  description: 'List recent leads from the Blue Mogul Suite CRM (crm_leads). Returns newest first. Optional status/limit filters.',
  inputSchema: { status: z.string().optional(), limit: z.number().int().min(1).max(200).optional() },
}, async ({ status, limit }) => {
  const rows = await q(
    `SELECT id, name, email, phone, company, source, status, industry, employee_count, service_interest, geography, lead_score, next_action_date, created_at
     FROM crm_leads WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at DESC LIMIT $2`,
    [status || null, limit || 50]
  );
  return ok({ count: rows.length, leads: rows });
});

server.registerTool('portal_search_leads', {
  title: 'Portal lead search',
  description: 'Search portal leads by name, email, or company (case-insensitive substring).',
  inputSchema: { query: z.string() },
}, async ({ query }) => {
  const like = `%${query}%`;
  const rows = await q(
    `SELECT id, name, email, phone, company, source, status, service_interest, lead_score, created_at
     FROM crm_leads WHERE name ILIKE $1 OR email ILIKE $1 OR company ILIKE $1 ORDER BY created_at DESC LIMIT 50`,
    [like]
  );
  return ok({ count: rows.length, leads: rows });
});

/* ---- Clients ---- */
server.registerTool('portal_list_clients', {
  title: 'Portal clients',
  description: 'List clients from the Blue Mogul Suite. Optional limit.',
  inputSchema: { limit: z.number().int().min(1).max(200).optional() },
}, async ({ limit }) => {
  const rows = await q(
    `SELECT id, name, email, phone, company, city, state, status, credit_balance, created_at
     FROM clients ORDER BY created_at DESC LIMIT $1`,
    [limit || 100]
  );
  return ok({ count: rows.length, clients: rows });
});

server.registerTool('portal_search_clients', {
  title: 'Portal client search',
  description: 'Search portal clients by name, email, or company (case-insensitive substring).',
  inputSchema: { query: z.string() },
}, async ({ query }) => {
  const like = `%${query}%`;
  const rows = await q(
    `SELECT id, name, email, phone, company, city, state, status, created_at
     FROM clients WHERE name ILIKE $1 OR email ILIKE $1 OR company ILIKE $1 ORDER BY created_at DESC LIMIT 50`,
    [like]
  );
  return ok({ count: rows.length, clients: rows });
});

/* ---- Tickets ---- */
server.registerTool('portal_list_tickets', {
  title: 'Portal tickets',
  description: 'List support tickets from the portal. Optional status/limit filters.',
  inputSchema: { status: z.string().optional(), limit: z.number().int().min(1).max(200).optional() },
}, async ({ status, limit }) => {
  const rows = await q(
    `SELECT t.id, t.subject, t.description, t.status, t.priority, t.source, c.name AS client_name, t.created_at, t.updated_at
     FROM tickets t LEFT JOIN clients c ON c.id = t.client_id
     WHERE ($1::text IS NULL OR t.status = $1) ORDER BY t.created_at DESC LIMIT $2`,
    [status || null, limit || 50]
  );
  return ok({ count: rows.length, tickets: rows });
});

/* ---- Invoices ---- */
server.registerTool('portal_list_invoices', {
  title: 'Portal invoices',
  description: 'List invoices from the portal. Optional status/limit filters.',
  inputSchema: { status: z.string().optional(), limit: z.number().int().min(1).max(200).optional() },
}, async ({ status, limit }) => {
  const rows = await q(
    `SELECT i.id, i.invoice_number, i.amount, i.tax, i.total, i.status, i.due_date, i.paid_date, c.name AS client_name, i.created_at
     FROM invoices i LEFT JOIN clients c ON c.id = i.client_id
     WHERE ($1::text IS NULL OR i.status = $1) ORDER BY i.created_at DESC LIMIT $2`,
    [status || null, limit || 50]
  );
  return ok({ count: rows.length, invoices: rows });
});

/* ---- Dashboard counts ---- */
server.registerTool('portal_dashboard', {
  title: 'Portal dashboard summary',
  description: 'Counts of leads, clients, open tickets, and unpaid invoices in the portal, plus recent leads.',
  inputSchema: {},
}, async () => {
  const [leads, clients, tickets, invoices] = await Promise.all([
    q('SELECT COUNT(*) AS c FROM crm_leads'),
    q('SELECT COUNT(*) AS c FROM clients'),
    q(`SELECT COUNT(*) AS c FROM tickets WHERE status NOT IN ('closed','resolved','done')`),
    q(`SELECT COUNT(*) AS c FROM invoices WHERE status NOT IN ('paid','cancelled')`),
  ]);
  const recent = await q('SELECT id, name, company, status, created_at FROM crm_leads ORDER BY created_at DESC LIMIT 10');
  return ok({
    leads: +leads[0].c, clients: +clients[0].c,
    open_tickets: +tickets[0].c, unpaid_invoices: +invoices[0].c,
    recent_leads: recent,
  });
});

/* ==================================================================
 * WRITE TOOLS — gated by PORTAL_MCP_WRITE_ENABLED=true
 * ================================================================== */

server.registerTool('portal_create_lead', {
  title: 'Create CRM lead',
  description: 'Create a lead in the Blue Mogul Suite CRM (crm_leads). Requires name; everything else optional. Use for website chat handoffs, contact forms and referrals. Gated by PORTAL_MCP_WRITE_ENABLED.',
  inputSchema: {
    name: z.string().min(1),
    email: z.string().optional(),
    phone: z.string().optional(),
    company: z.string().optional(),
    source: z.string().optional(),
    notes: z.string().optional(),
    industry: z.string().optional(),
    employee_count: z.string().optional(),
    service_interest: z.string().optional(),
    geography: z.string().optional(),
  },
}, async (args) => {
  requireWrite();
  const a = args;
  const rows = await q(
    `INSERT INTO crm_leads
       (name, email, phone, company, source, status, notes, industry, employee_count,
        service_interest, geography, created_at, updated_at)
     VALUES ($1,$2,$3,$4,COALESCE($5,'website_chat'),'new',$6,$7,$8,$9,$10,NOW(),NOW())
     RETURNING id, name, email, company, status, source, created_at`,
    [
      a.name,
      a.email || null,
      a.phone || null,
      a.company || null,
      a.source || null,
      a.notes || null,
      a.industry || null,
      a.employee_count || null,
      a.service_interest || null,
      a.geography || null,
    ]
  );
  return ok({ created: true, lead: rows[0] });
});

server.registerTool('portal_create_ticket', {
  title: 'Create support ticket',
  description: 'Create a new support ticket in the portal. Requires client_id, subject. Gated by PORTAL_MCP_WRITE_ENABLED.',
  inputSchema: {
    client_id: z.number().int(),
    subject: z.string().min(1),
    description: z.string().optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    source: z.string().optional(),
  },
}, async (args) => {
  requireWrite();
  const { client_id, subject, description, priority, source } = args;
  const rows = await q(
    `INSERT INTO tickets (client_id, subject, description, status, priority, source, created_at, updated_at)
     VALUES ($1, $2, $3, 'open', $4, $5, NOW(), NOW()) RETURNING id, subject, status, created_at`,
    [client_id, subject, description || null, priority || 'medium', source || 'portal-mcp']
  );
  return ok({ created: true, ticket: rows[0] });
});

server.registerTool('portal_create_invoice', {
  title: 'Create invoice',
  description: 'Create a new unpaid invoice. Requires client_id and amount. Invoice number auto-generated. Gated by PORTAL_MCP_WRITE_ENABLED.',
  inputSchema: {
    client_id: z.number().int(),
    amount: z.number().positive(),
    tax: z.number().min(0).optional(),
    due_date: z.string().optional(),
    description: z.string().optional(),
  },
}, async (args) => {
  requireWrite();
  const { client_id, amount, tax, due_date, description } = args;

  // Auto-generate invoice number: INV-XXXXX (next sequential)
  const lastRow = await q(
    `SELECT MAX(CAST(REPLACE(invoice_number, 'INV-', '') AS INTEGER)) AS max_num
     FROM invoices WHERE invoice_number ~ '^INV-[0-9]+$'`
  );
  const nextNum = ((lastRow[0]?.max_num || 0) + 1);
  const invoiceNumber = `INV-${String(nextNum).padStart(5, '0')}`;
  const total = amount + (tax || 0);

  const rows = await q(
    `INSERT INTO invoices (client_id, invoice_number, amount, tax, total, status, due_date, created_at)
     VALUES ($1, $2, $3, $4, $5, 'unpaid', $6, NOW()) RETURNING id, invoice_number, amount, tax, total, status`,
    [client_id, invoiceNumber, amount, tax || 0, total, due_date || null]
  );
  return ok({ created: true, invoice: rows[0] });
});

server.registerTool('portal_update_lead_status', {
  title: 'Update lead status',
  description: 'Update the status and/or lead score of a CRM lead. Gated by PORTAL_MCP_WRITE_ENABLED.',
  inputSchema: {
    lead_id: z.number().int(),
    status: z.enum(['new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost', 'closed']).optional(),
    lead_score: z.number().int().min(0).max(100).optional(),
    notes: z.string().optional(),
  },
}, async (args) => {
  requireWrite();
  const { lead_id, status, lead_score, notes } = args;

  const setClauses = [];
  const params = [];
  let idx = 1;

  if (status) { setClauses.push(`status = $${idx++}`); params.push(status); }
  if (lead_score !== undefined) { setClauses.push(`lead_score = $${idx++}`); params.push(lead_score); }
  if (notes) { setClauses.push(`notes = $${idx++}`); params.push(notes); }

  if (setClauses.length === 0) {
    return ok({ updated: false, reason: 'No fields to update (provide at least one of: status, lead_score, notes)' });
  }

  params.push(lead_id);
  const rows = await q(
    `UPDATE crm_leads SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING id, name, status, lead_score`,
    params
  );
  if (rows.length === 0) return ok({ updated: false, reason: `Lead ${lead_id} not found` });
  return ok({ updated: true, lead: rows[0] });
});

const transport = new StdioServerTransport();
main().catch((e) => { console.error('portal-mcp fatal:', e); process.exit(1); });
async function main() {
  await server.connect(transport);
}
