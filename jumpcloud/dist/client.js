import { log } from "./logger.js";
const DEFAULT_BASE = "https://console.jumpcloud.com/api";
export class JumpCloudClient {
    apiKey;
    baseUrl;
    constructor() {
        this.apiKey = process.env.JUMPCLOUD_API_KEY ?? "";
        this.baseUrl = process.env.JUMPCLOUD_BASE_URL ?? DEFAULT_BASE;
        if (!this.apiKey) {
            throw new Error("JUMPCLOUD_API_KEY must be set.");
        }
    }
    async executeFetch(url, init, method, path, retries = 3, delay = 1000) {
        try {
            const res = await fetch(url, init);
            if ((res.status === 429 || res.status >= 500) && retries > 0) {
                const retryAfterHeader = res.headers.get("retry-after");
                let retryAfterDelay = delay;
                if (retryAfterHeader) {
                    const parsedSeconds = parseInt(retryAfterHeader, 10);
                    if (!isNaN(parsedSeconds) && parsedSeconds > 0) {
                        retryAfterDelay = parsedSeconds * 1000;
                        log.warn(`Rate limit hit (HTTP 429). Server requested Retry-After: ${parsedSeconds}s. Respecting header...`);
                    }
                }
                else {
                    log.warn(`Transient response (${res.status}) from JumpCloud. Retrying in ${delay}ms...`);
                }
                const backoff = retryAfterDelay * 2 + Math.random() * 200;
                await new Promise((resolve) => setTimeout(resolve, backoff));
                return this.executeFetch(url, init, method, path, retries - 1, backoff);
            }
            return res;
        }
        catch (err) {
            if (retries > 0) {
                log.warn(`Network error encountered: ${err instanceof Error ? err.message : String(err)}. Retrying in ${delay}ms...`);
                const backoff = delay * 2 + Math.random() * 200;
                await new Promise((resolve) => setTimeout(resolve, backoff));
                return this.executeFetch(url, init, method, path, retries - 1, backoff);
            }
            throw err;
        }
    }
    async request(method, path, options = {}) {
        log.info(`Executing JumpCloud API Request: ${method} ${path}`);
        let fullUrl = `${this.baseUrl}${path}`;
        const headers = {
            "x-api-key": this.apiKey,
            Accept: "application/json",
            "Content-Type": "application/json",
        };
        if (options.query && Object.keys(options.query).length > 0) {
            const params = new URLSearchParams();
            for (const [k, v] of Object.entries(options.query)) {
                if (v !== undefined && v !== "") {
                    params.set(k, String(v));
                }
            }
            const qs = params.toString();
            if (qs)
                fullUrl += `?${qs}`;
        }
        const body = method === "GET"
            ? undefined
            : options.body !== undefined
                ? JSON.stringify(options.body)
                : "{}";
        const res = await this.executeFetch(fullUrl, { method, headers, body }, method, path);
        if (!res.ok) {
            const text = await res.text();
            log.error(`JumpCloud API error ${res.status} on ${method} ${path}: ${text}`);
            throw new Error(`JumpCloud API error ${res.status} on ${method} ${path}: ${text}`);
        }
        if (res.status === 204 || res.headers.get("content-length") === "0") {
            return {};
        }
        return res.json();
    }
    get(path, query) {
        return this.request("GET", path, { query });
    }
    post(path, body, query) {
        return this.request("POST", path, { body, query });
    }
}
let _client = null;
function getInstance() {
    if (!_client)
        _client = new JumpCloudClient();
    return _client;
}
export const client = new Proxy({}, {
    get(_target, prop) {
        const instance = getInstance();
        const value = instance[prop];
        if (typeof value === "function") {
            return value.bind(instance);
        }
        return value;
    },
});
//# sourceMappingURL=client.js.map