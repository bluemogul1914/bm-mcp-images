import { z } from "zod";
import { client } from "../client.js";
const LimitSchema = z
    .number()
    .int()
    .min(1)
    .max(200)
    .optional()
    .describe("Number of results to return (default 10, max 200).");
const SkipSchema = z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Number of results to skip for pagination.");
export const systemTools = [
    {
        name: "list_systems",
        description: "List JumpCloud systems (endpoints/devices) via v1 /api/systems. Returns {totalCount, results}.",
        inputSchema: z.object({
            limit: LimitSchema,
            skip: SkipSchema,
            search: z.string().optional().describe("Optional search term (hostname/OS/etc.)."),
        }),
        async handler(input) {
            const { limit, skip, search } = input;
            const query = {};
            if (limit !== undefined)
                query.limit = limit;
            if (skip !== undefined)
                query.skip = skip;
            if (search)
                query.search = search;
            return client.get("/systems", query);
        },
    },
];
//# sourceMappingURL=systems.js.map