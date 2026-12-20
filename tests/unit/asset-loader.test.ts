import { describe, expect, it, vi } from 'vitest';
import { AssetLoader } from '../../src/core/asset-loader';
import { parseIntro } from '../../src/data/intro';

const content = {
  schemaVersion: '1.0.0', sceneId: 'SCN_INTRO', nodeId: 'NODE_001',
  chapter: '序幕 · 雨夜残页', location: '松江古籍馆',
  notification: '腊月二十七 · 壬戌', paragraphs: ['2026 年，春雨夜，松江古籍馆。'],
};

describe('本地资源加载', () => {
  it('默认 fetch 保留宿主上下文，避免浏览器 Illegal invocation', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(function (this: unknown) {
      expect(this).toBe(globalThis);
      return Promise.resolve(new Response(JSON.stringify(content)));
    });
    const loader = new AssetLoader('http://localhost/');
    await expect(loader.loadJson('intro.json', parseIntro)).resolves.toEqual(content);
  });
  it('从子目录加载并发请求只取一次', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(content)));
    const loader = new AssetLoader('http://localhost/game/', fetcher);
    const values = await Promise.all([
      loader.loadJson('assets/content/intro.json', parseIntro),
      loader.loadJson('assets/content/intro.json', parseIntro),
    ]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe('http://localhost/game/assets/content/intro.json');
    expect(values[0]).toEqual(content);
    expect(values[1]).toEqual(content);
  });
  it('拒绝跨域和越过游戏目录的资源', async () => {
    const fetcher = vi.fn<typeof fetch>();
    const loader = new AssetLoader('http://localhost/game/', fetcher);
    await expect(loader.loadJson('https://example.com/intro.json', parseIntro)).rejects.toThrow('自身目录');
    await expect(loader.loadJson('../intro.json', parseIntro)).rejects.toThrow('自身目录');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('HTTP 错误后可以重新请求', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(content)));
    const loader = new AssetLoader('http://localhost/', fetcher);
    await expect(loader.loadJson('intro.json', parseIntro)).rejects.toThrow('503');
    await expect(loader.loadJson('intro.json', parseIntro)).resolves.toEqual(content);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('断连后不污染缓存', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify(content)));
    const loader = new AssetLoader('http://localhost/', fetcher);
    await expect(loader.loadJson('intro.json', parseIntro)).rejects.toThrow('fetch');
    await expect(loader.loadJson('intro.json', parseIntro)).resolves.toEqual(content);
  });
  it('坏 JSON 和格式错误都不会伪装为加载成功', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{'))
      .mockResolvedValueOnce(new Response('{}'))
      .mockResolvedValueOnce(new Response(JSON.stringify(content)));
    const loader = new AssetLoader('http://localhost/', fetcher);
    await expect(loader.loadJson('intro.json', parseIntro)).rejects.toThrow();
    await expect(loader.loadJson('intro.json', parseIntro)).rejects.toThrow('规格');
    await expect(loader.loadJson('intro.json', parseIntro)).resolves.toEqual(content);
  });
});

describe('序幕配置校验', () => {
  it.each([null, [], {}, { ...content, sceneId: 'STAGE_1' },
    { ...content, paragraphs: [] }, { ...content, paragraphs: [123] },
    { ...content, chapter: '' }, { ...content, paragraphs: [' '] },
  ])('拒绝不完整配置 %#', (value) => {
    expect(() => parseIntro(value)).toThrow('规格');
  });
  it('接受现有节点并冻结已校验文案', () => {
    const result = parseIntro(content);
    expect(result.nodeId).toBe('NODE_001');
    expect(Object.isFrozen(result.paragraphs)).toBe(true);
  });
});
