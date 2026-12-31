/**
 * Safe, structured logging utility for MCP servers.
 * Outputs exclusively to process.stderr to prevent corrupting the stdio transport channel (stdout).
 */
export declare const log: {
    debug: (message: string) => void;
    info: (message: string) => void;
    warn: (message: string) => void;
    error: (message: string, error?: unknown) => void;
};
//# sourceMappingURL=logger.d.ts.map