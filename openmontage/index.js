// OpenMontage MCP bridge — exposes OpenMontage's media tools to LibreChat (BM AI).
// Tools live in the OpenMontage venv on h03; this bridge runs on the LibreChat host
// (h02) and invokes them over SSH via om_invoke.py. Secrets stay in h03's .env.
const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { ListToolsRequestSchema, CallToolRequestSchema } = require('@modelcontextprotocol/sdk/types.js');
const { z } = require('zod');
const { execFileSync } = require('child_process');

const H03 = process.env.OM_H03 || '100.115.18.71';
const OM_USER = process.env.OM_USER || 'bluemogul';
const KEY = process.env.OM_SSH_KEY || '/home/bluemogul/.hermes/profiles/dev/.ssh/id_ed25519';
const PY = '/opt/openmontage/.venv/bin/python';
const INVOKE = '/opt/openmontage/om_invoke.py';

// Curated tool surface for video creation with the free keys + local tools.
const CURATED = [
  ['pexels_image', 'Search + download a free stock PHOTO from Pexels by query. Returns a local file the composition can use.'],
  ['pexels_video', 'Search + download a free stock VIDEO clip from Pexels by query. Returns a local file.'],
  ['pixabay_video', 'Search + download free stock video from Pixabay by query.'],
  ['google_tts', 'Generate a voiceover/narration audio file from text using Google TTS (700+ voices, free tier).'],
  ['piper_tts', 'Generate local offline TTS narration audio from text (no API key, free).'],
  ['google_music', 'Generate background music via Google Lyria (shares the Google/Gemini key).'],
  ['gemini_omni_video', 'Generate a short AI video clip from a text prompt via Gemini Omni (developer API key).'],
  ['veo_video', 'Generate AI video via Veo (Google key).'],
  ['video_compose', 'Compose/assemble video (ffmpeg) — trim, concat, resize, overlay assets into a final cut.'],
  ['video_trimmer', 'Trim a video clip with ffmpeg.'],
  ['audio_mixer', 'Mix/process audio with ffmpeg (e.g. duck music under narration).'],
  ['video_stitch', 'Stitch multiple clips into one with ffmpeg.'],
  ['heygen_video', 'Generate an avatar video via HeyGen (Composio connection; pass text/script + optional avatar_id, voice_id).'],
  ['hyperframes_compose', 'Render an animated motion-graphic / title-card / lower-third video from HTML (HyperFrames)']
];

function ssh(args) {
  // Run om_invoke.py on h03; returns parsed JSON or throws with stderr.
  const sshArg = [
    '-o','StrictHostKeyChecking=accept-new','-o','UserKnownHostsFile=/dev/null',
    '-o','BatchMode=yes','-o','ConnectTimeout=20','-i',KEY,
    `${OM_USER}@${H03}`,
    `${PY} ${INVOKE} ${args.map(a => `'${a}'`).join(' ')}`
  ];
  try {
    const out = execFileSync('ssh', sshArg, { encoding: 'utf-8', maxBuffer: 50*1024*1024, timeout: 180000 });
    const text = out.trim();
    // Result is the last JSON line (agent chatter may precede).
    const lines = text.split('\n');
    for (let i = lines.length-1; i >= 0; i--) {
      const line = lines[i].trim();
      if (line.startsWith('{')) {
        try { return JSON.parse(line); } catch {}
      }
    }
    return { error: 'no JSON in output', raw: text.slice(0,500) };
  } catch (e) {
    return { error: 'ssh invoke failed', detail: (e.stderr||'').slice(0,800) || e.message };
  }
}

const server = new Server(
  { name: 'openmontage-mcp', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: CURATED.map(([name, desc]) => ({
    name,
    description: desc + ' (OpenMontage; invoke via h03 venv; returns JSON).',
    inputSchema: {
      type: 'object',
      properties: {
        inputs: { type: 'object', description: 'Tool arguments as a JSON object (e.g. {query, per_page} or {text}).' },
      },
      required: ['inputs'],
    },
  })).concat([
    {
      name: 'om_tool_list',
      description: 'List all 121 OpenMontage tools with capability/provider so BM AI can discover what is available.',
      inputSchema: { type: 'object', properties: {}, required: [] },
    },
  ]),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  try {
    if (name === 'om_tool_list') {
      const r = ssh(['--list']);
      if (r.error) return { content: [{ type: 'text', text: JSON.stringify(r) }], isError: true };
      return { content: [{ type: 'text', text: JSON.stringify(r, null, 2).slice(0, 15000) }] };
    }
    const found = CURATED.find(([n]) => n === name);
    if (!found) return { content: [{ type: 'text', text: `unknown tool: ${name}` }], isError: true };
    const inputs = (args && args.inputs) || {};
    // args may be passed flat; if inputs is empty and args has keys, use args
    const effective = Object.keys(inputs).length ? inputs : (args||{});
    const r = ssh([name, JSON.stringify(effective)]);
    return { content: [{ type: 'text', text: JSON.stringify(r, null, 2) }], isError: !!(r.error && !r.success && r.error) || (r.success === false && r.error) };
  } catch (e) {
    return { content: [{ type: 'text', text: `ERROR: ${e.message}` }], isError: true };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
main().catch((e) => { process.stderr.write(String(e) + '\\n'); process.exit(1); });