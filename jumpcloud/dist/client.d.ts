interface RequestOptions {
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
}
export declare class JumpCloudClient {
    private apiKey;
    private baseUrl;
    constructor();
    private executeFetch;
    request<T>(method: string, path: string, options?: RequestOptions): Promise<T>;
    get<T>(path: string, query?: Record<string, string | number | boolean | undefined>): Promise<T>;
    post<T>(path: string, body?: unknown, query?: Record<string, string | number | boolean | undefined>): Promise<T>;
}
export declare const client: JumpCloudClient;
export {};
//# sourceMappingURL=client.d.ts.map