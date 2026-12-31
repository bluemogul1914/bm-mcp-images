import { userTools } from "./users.js";
import { groupTools } from "./groups.js";
import { systemTools } from "./systems.js";
import { appTools } from "./apps.js";
import type { Tool } from "./types.js";

export const allTools: Tool[] = [
  ...userTools,
  ...groupTools,
  ...systemTools,
  ...appTools,
];

export type { Tool };
