export class AssetLoader {
  private readonly pending = new Map<string, Promise<unknown>>();
  private readonly baseUrl: URL;

  constructor(baseUrl: string, private readonly fetcher: typeof fetch = globalThis.fetch.bind(globalThis)) {
    this.baseUrl = new URL(baseUrl);
  }

  async loadJson<T>(path: string, parse: (value: unknown) => T): Promise<T> {
    const url = new URL(path, this.baseUrl);
    if (url.origin !== this.baseUrl.origin || !url.pathname.startsWith(this.baseUrl.pathname)) {
      throw new Error('资源必须来自游戏自身目录');
    }
    const key = url.href;
    let request = this.pending.get(key);
    if (!request) {
      request = this.fetchJson(key);
      this.pending.set(key, request);
    }
    try {
      return parse(await request);
    } catch (error) {
      this.pending.delete(key);
      throw error;
    }
  }

  private async fetchJson(url: string): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await this.fetcher(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`本地资源读取失败：HTTP ${response.status}`);
      return await response.json() as unknown;
    } finally {
      clearTimeout(timeout);
    }
  }
}
