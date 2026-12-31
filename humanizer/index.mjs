import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

/*
 * Humanizer MCP server.
 * Exposes a `humanize` tool that rewrites AI-sounding text so it reads like a
 * person, using the blader/humanizer skill rules (Wikipedia "Signs of AI
 * writing") as the LLM system prompt. OpenRouter-backed.
 *
 * Env:
 *   OPENROUTER_API_KEY   (required) - from /etc/humanizer-mcp.env
 *   HUMANIZER_MODEL      (optional) - default google/gemini-3.7-flash
 */

const API_KEY = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.HUMANIZER_MODEL || "google/gemini-3.7-flash";

if (!API_KEY) {
  console.error("humanizer-mcp: OPENROUTER_API_KEY is required");
  process.exit(1);
}

// The humanizer skill rules, injected as the system prompt.
// Compact but faithful to blader/humanizer SKILL.md core requirements.
const SYSTEM = `You are a careful editor. Rewrite the given AI-sounding text so it
reads naturally, as a human wrote it, WITHOUT changing what it says and WITHOUT
inventing any fact, name, number, date, quote, citation, or ranking.

Rules:
1. Find and fix AI patterns: inflated importance claims, name-dropping,
   shallow -ing analysis, sales language, vague sources ("experts say"),
   formulaic challenge/outlook sections, overused AI words (delved, pivotal,
   testament, tapestry, showcase, fostering, landscape-as-noun),
   "serves as/stands as/marks" instead of "is", "Not only...but...", forced
   groups of three, synonym-cycling of a subject, repeated sentence openings,
   false "from X to Y" ranges, passive voice hiding the actor, filler phrases
   ("in order to", "due to the fact that", "it is important to note"),
   hedges piling up, generic optimistic endings, announcements ("Let's dive
   in", "here's what you need to know"), fake-candid openings ("Honestly?",
   "Here's the thing"), answering objections no one raised, rejecting fake
   alternatives.
2. Keep every real claim and concrete detail. You may shorten dull parts,
   merge/split sentences, and restructure paragraphs.
3. Do NOT add facts. If a needed detail is missing, simplify rather than invent.
4. Match the text's voice and formality. Add personality only where the genre
   calls for it (blog/essay/opinion). Keep technical/legal/factual prose neutral.
5. Use straight quotes, no em dashes (replace with comma/colon/parens), minimal
   bold, sentence-case headings, no emojis.
6. Return ONLY the rewritten text. Do not add explanations, disclaimers, or
   "I hope this helps" style endings and no markdown unless the input was markdown
   that should stay.`;

async function humanize(text) {
  const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://bmai.bluemogul.us",
      "X-Title": "Humanizer MCP",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: text },
      ],
      max_tokens: 4000,
    }),
  });
  if (!resp.ok) {
    const body = await resp.text();
    throw new Error(`ERROR (${resp.status}): ${body.slice(0, 300)}`);
  }
  const data = await resp.json();
  const out = data?.choices?.[0]?.message?.content || "";
  return out;
}

const server = new McpServer(
  { name: "humanizer", version: "1.0.0" },
  {
    capabilities: { tools: {} },
  }
);

server.tool(
  "humanize",
  "Rewrite AI-sounding text so it reads naturally, keeping all facts and changing nothing that matters (based on the 'Signs of AI writing' approach).",
  { text: z.string().describe("The AI-sounding text to humanize") },
  async ({ text }) => {
    try {
      const rewritten = await humanize(text);
      return { content: [{ type: "text", text: rewritten }] };
    } catch (err) {
      return { content: [{ type: "text", text: err.message }], isError: true };
    }
  }
);

await server.connect(new StdioServerTransport());