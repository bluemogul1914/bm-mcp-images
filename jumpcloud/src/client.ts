import { log } from "./logger.js";

const DEFAULT_BASE = "https://console.jumpcloud.com/api";

interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}

export class JumpCloudClient {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    this.apiKey = process.env.JUMPCLOUD_API_KEY ?? "";
    this.baseUrl = process.env.JUMPCLOUD_BASE_URL ?? DEFAULT_BASE;

    if (!this.apiKey) {
      throw new Error("JUMPCLOUD_API_KEY must be set.");
    }
  }

  private async executeFetch(
    url: string,
    init: RequestInit,
    method: string,
    path: string,
    retries = 3,
    delay = 1000
  ): Promise<Response> {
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
        } else {
          log.warn(`Transient response (${res.status}) from JumpCloud. Retrying in ${delay}ms...`);
        }

        const backoff = retryAfterDelay * 2 + Math.random() * 200;
        await new Promise((resolve) => setTimeout(resolve, backoff));
        return this.executeFetch(url, init, method, path, retries - 1, backoff);
      }

      return res;
    } catch (err) {
      if (retries > 0) {
        log.warn(`Network error encountered: ${err instanceof Error ? err.message : String(err)}. Retrying in ${delay}ms...`);
        const backoff = delay * 2 + Math.random() * 200;
        await new Promise((resolve) => setTimeout(resolve, backoff));
        return this.executeFetch(url, init, method, path, retries - 1, backoff);
      }
      throw err;
    }
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    log.info(`Executing JumpCloud API Request: ${method} ${path}`);
    let fullUrl = `${this.baseUrl}${path}`;

    const headers: Record<string, string> = {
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
      if (qs) fullUrl += `?${qs}`;
    }

    const body =
      method === "GET"
        ? undefined
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : "{}";

    const res = await this.executeFetch(
      fullUrl,
      { method, headers, body },
      method,
      path
    );

    if (!res.ok) {
      const text = await res.text();
      log.error(`JumpCloud API error ${res.status} on ${method} ${path}: ${text}`);
      throw new Error(`JumpCloud API error ${res.status} on ${method} ${path}: ${text}`);
    }

    if (res.status === 204 || res.headers.get("content-length") === "0") {
      return {} as T;
    }

    return res.json() as Promise<T>;
  }

  get<T>(path: string, query?: Record<string, string | number | boolean | undefined>) {
    return this.request<T>("GET", path, { query });
  }

  post<T>(path: string, body?: unknown, query?: Record<string, string | number | boolean | undefined>) {
    return this.request<T>("POST", path, { body, query });
  }
}

let _client: JumpCloudClient | null = null;

function getInstance(): JumpCloudClient {
  if (!_client) _client = new JumpCloudClient();
  return _client;
}

export const client: JumpCloudClient = new Proxy({} as JumpCloudClient, {
  get(_target, prop) {
    const instance = getInstance();
    const value = (instance as unknown as Record<string | symbol, unknown>)[prop];
    if (typeof value === "function") {
      return (value as (...args: unknown[]) => unknown).bind(instance);
    }
    return value;
  },
});
