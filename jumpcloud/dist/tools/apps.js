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
export const appTools = [
    {
        name: "list_applications",
        description: "List JumpCloud SSO applications (V2).",
        inputSchema: z.object({
            limit: LimitSchema,
            skip: SkipSchema,
        }),
        async handler(input) {
            const { limit, skip } = input;
            return client.get("/v2/applications", { limit, skip });
        },
    },
    {
        name: "list_directories",
        description: "List JumpCloud directories (e.g. Active Directory, G Suite, LDAP) (V2).",
        inputSchema: z.object({
            limit: LimitSchema,
            skip: SkipSchema,
            sort: z.string().optional().describe("Sort direction: 'asc' or 'desc' (default asc)."),
        }),
        async handler(input) {
            const { limit, skip, sort } = input;
            return client.get("/v2/directories", { limit, skip, sort });
        },
    },
];
//# sourceMappingURL=apps.js.map