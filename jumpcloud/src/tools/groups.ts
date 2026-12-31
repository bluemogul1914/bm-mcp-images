import { z } from "zod";
import { client } from "../client.js";
import type { Tool } from "./types.js";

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

export const groupTools: Tool[] = [
  {
    name: "list_user_groups",
    description: "List JumpCloud user groups (V2).",
    inputSchema: z.object({
      limit: LimitSchema,
      skip: SkipSchema,
      search: z.string().optional().describe("Optional search term for user group name."),
    }),
    async handler(input) {
      const { limit, skip, search } = input as {
        limit?: number;
        skip?: number;
        search?: string;
      };
      return client.get("/v2/usergroups", { limit, skip, search });
    },
  },

  {
    name: "list_system_groups",
    description: "List JumpCloud system groups (V2).",
    inputSchema: z.object({
      limit: LimitSchema,
      skip: SkipSchema,
      search: z.string().optional().describe("Optional search term for system group name."),
    }),
    async handler(input) {
      const { limit, skip, search } = input as {
        limit?: number;
        skip?: number;
        search?: string;
      };
      return client.get("/v2/systemgroups", { limit, skip, search });
    },
  },
];
