#!/usr/bin/env node
import "dotenv/config";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { zodToJsonSchema } from "zod-to-json-schema";
import { allTools } from "./tools/index.js";
import { log } from "./logger.js";
const server = new Server({ name: "jumpcloud-mcp", version: "1.0.0" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => {
    const tools = allTools.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: zodToJsonSchema(t.inputSchema, { $refStrategy: "none" }),
    }));
    return { tools };
});
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const tool = allTools.find((t) => t.name === name);
    if (!tool) {
        return {
            content: [{ type: "text", text: `Unknown tool: "${name}"` }],
            isError: true,
        };
    }
    try {
        const parsed = tool.inputSchema.parse(args ?? {});
        const result = await tool.handler(parsed);
        return {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
    }
    catch (err) {
        log.error(`Error executing tool "${name}"`, err);
        if (err instanceof Error && err.name === "ZodError") {
            return {
                content: [{ type: "text", text: `Validation Error: ${err.message}` }],
                isError: true,
            };
        }
        const clientMessage = err instanceof Error ? err.message : String(err);
        return {
            content: [{ type: "text", text: `Error: ${clientMessage}` }],
            isError: true,
        };
    }
});
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
main().catch((err) => {
    process.stderr.write(`Fatal: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
});
//# sourceMappingURL=index.js.map