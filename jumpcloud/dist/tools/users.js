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
export const userTools = [
    {
        name: "list_users",
        description: "List JumpCloud users (v1 /api/users). Returns {totalCount, results} with optional pagination and search term.",
        inputSchema: z.object({
            limit: LimitSchema,
            skip: SkipSchema,
            search: z.string().optional().describe("Full or partial username/email/first/last name to search for."),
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
            return client.get("/users", query);
        },
    },
    {
        name: "get_user",
        description: "Get a single JumpCloud user by its ID (v1 /api/users/{id}).",
        inputSchema: z.object({
            id: z.string().describe("The JumpCloud user ID (UUID)."),
        }),
        async handler(input) {
            const { id } = input;
            return client.get(`/users/${id}`);
        },
    },
    {
        name: "search_users",
        description: "Search JumpCloud users via the search API (POST /api/search/systemusers). Supports a free-text search term and optional field filters.",
        inputSchema: z.object({
            search: z.string().describe("Free-text search term to match against user fields."),
            fields: z.array(z.string()).optional().describe("User fields to return, e.g. ['username','email','firstname','lastname']."),
            filter: z
                .array(z.record(z.string()))
                .optional()
                .describe("List of field filter objects, e.g. [{'username':'tracy'}]."),
            limit: z.number().int().min(1).max(200).optional().describe("Number of results to return."),
            skip: z.number().int().min(0).optional().describe("Number of results to skip."),
        }),
        async handler(input) {
            const { search, fields, filter, limit, skip } = input;
            const body = { search };
            if (fields)
                body.fields = fields;
            if (filter)
                body.filter = filter;
            if (limit !== undefined)
                body.limit = limit;
            if (skip !== undefined)
                body.skip = skip;
            return client.post("/search/systemusers", body);
        },
    },
];
//# sourceMappingURL=users.js.map