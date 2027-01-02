import fs from 'fs';
import os from 'os';
import path from 'path';
import vm from 'vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computePrecacheVersion, injectSwPrecache } from '../../../vite.config';
import { getInitialOnlineStatus } from '../../hooks/useOnlineStatus';
import { registerServiceWorker } from '../registerServiceWorker';

describe('PWA manifest and assets', () => {
  const manifestPath = path.resolve(process.cwd(), 'public/manifest.webmanifest');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  it('defines required installability metadata', () => {
    expect(manifest.name).toBeTruthy();
    expect(manifest.short_name).toBe('CivicPulse');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(manifest.background_color).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('references icon files that exist in public/', () => {
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);

    const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');

    for (const icon of manifest.icons as Array<{ src: string }>) {
      const iconPath = path.resolve(process.cwd(), 'public', icon.src.replace(/^\//, ''));
      expect(fs.existsSync(iconPath)).toBe(true);
    }
  });
});

describe('getInitialOnlineStatus', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns false when navigator.onLine is false', () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(getInitialOnlineStatus()).toBe(false);
  });

  it('returns true when navigator.onLine is true', () => {
    vi.stubGlobal('navigator', { onLine: true });
    expect(getInitialOnlineStatus()).toBe(true);
  });
});

describe('registerServiceWorker', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not register outside production builds', () => {
    const register = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('window', { addEventListener: vi.fn() });
    vi.stubGlobal('document', { readyState: 'complete' });
    vi.stubGlobal('navigator', { serviceWorker: { register } });

    registerServiceWorker();
    expect(register).not.toHaveBeenCalled();
  });
});

describe('injectSwPrecache and computePrecacheVersion', () => {
  const swTemplate = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
  const validAssets = ['/', '/index.html', '/manifest.webmanifest', '/assets/app.js'];

  it('injects version and precache URLs cleanly', () => {
    const output = injectSwPrecache(swTemplate, validAssets, 'abc123def456');
    expect(output).toContain('const CACHE_VERSION = "abc123def456";');
    expect(output).toContain('"/assets/app.js"');
    expect(output).not.toContain('__CIVICPULSE_CACHE_VERSION__');
    expect(output).not.toContain('__CIVICPULSE_PRECACHE_URLS__');
  });

  it('throws when cache version placeholder is missing', () => {
    expect(() => injectSwPrecache('const CACHE_VERSION = "fixed";', validAssets, 'v1')).toThrow(
      /cache version/i,
    );
  });

  it('throws when precache URL placeholder is missing', () => {
    const broken = `const CACHE_VERSION = '__CIVICPULSE_CACHE_VERSION__';`;
    expect(() => injectSwPrecache(broken, validAssets, 'v1')).toThrow(/precache URLs/i);
  });

  it('throws when required app shell files are missing or /sw.js is included', () => {
    expect(() => injectSwPrecache(swTemplate, ['/assets/app.js'], 'v1')).toThrow(/missing/i);
    expect(() => injectSwPrecache(swTemplate, [...validAssets, '/sw.js'], 'v1')).toThrow(/sw\.js/i);
  });

  it('changes precache version hash when asset contents change', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'civicpulse-sw-test-'));
    try {
      const indexFile = path.join(tmpDir, 'index.html');
      fs.writeFileSync(indexFile, '<html>v1</html>', 'utf8');
      const v1 = computePrecacheVersion(tmpDir, ['/', '/index.html']);

      fs.writeFileSync(indexFile, '<html>v2</html>', 'utf8');
      const v2 = computePrecacheVersion(tmpDir, ['/', '/index.html']);

      expect(v1).toHaveLength(12);
      expect(v2).toHaveLength(12);
      expect(v1).not.toBe(v2);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('service worker lifecycle and fetch behavior', () => {
  function loadServiceWorker(origin = 'https://civicpulse.test') {
    const listeners = new Map<string, (event: unknown) => void>();
    const deletedCaches: string[] = [];
    const store = new Map<string, unknown>([
      ['/index.html', { ok: true, status: 200, body: 'cached-shell' }],
    ]);

    const cacheApi = {
      open: vi.fn(async () => ({
        addAll: vi.fn(async () => undefined),
        put: vi.fn(async (key: string | { url: string }, value: unknown) => {
          store.set(typeof key === 'string' ? key : new URL(key.url).pathname, value);
        }),
      })),
      keys: vi.fn(async () => [
        'civicpulse-precache-old',
        'civicpulse-runtime-old',
        'civicpulse-precache-testver12345',
        'unrelated-app-cache',
      ]),
      delete: vi.fn(async (name: string) => {
        deletedCaches.push(name);
        return true;
      }),
      match: vi.fn(async (req: string | { url: string }) => {
        const key = typeof req === 'string' ? req : new URL(req.url).pathname;
        return store.get(key);
      }),
    };

    const fetchMock = vi.fn(async () => {
      throw new Error('offline');
    });

    const selfMock = {
      location: { origin },
      addEventListener: (type: string, handler: (event: unknown) => void) => {
        listeners.set(type, handler);
      },
      skipWaiting: vi.fn(async () => undefined),
      clients: { claim: vi.fn(async () => undefined) },
    };

    const rawSw = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
    const injectedSw = injectSwPrecache(
      rawSw,
      ['/', '/index.html', '/manifest.webmanifest'],
      'testver12345',
    );

    vm.runInNewContext(injectedSw, {
      self: selfMock,
      caches: cacheApi,
      fetch: fetchMock,
      URL,
      Response,
    });

    return { listeners, deletedCaches, fetchMock };
  }

  it('cleans up old civicpulse caches while preserving unrelated caches', async () => {
    const { listeners, deletedCaches } = loadServiceWorker();
    let pending: Promise<unknown> | undefined;
    listeners.get('activate')?.({
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });
    await pending;

    expect(deletedCaches).toEqual(['civicpulse-precache-old', 'civicpulse-runtime-old']);
  });

  it('bypasses cross-origin requests and /sw.js', () => {
    const { listeners } = loadServiceWorker();
    const fetchHandler = listeners.get('fetch')!;

    const crossOriginRespond = vi.fn();
    fetchHandler({
      request: { method: 'GET', url: 'https://api.maptiler.com/maps/streets/0/0/0.png', mode: 'cors' },
      respondWith: crossOriginRespond,
    });
    expect(crossOriginRespond).not.toHaveBeenCalled();

    const swRespond = vi.fn();
    fetchHandler({
      request: { method: 'GET', url: 'https://civicpulse.test/sw.js', mode: 'no-cors' },
      respondWith: swRespond,
    });
    expect(swRespond).not.toHaveBeenCalled();
  });

  it('falls back to cached /index.html for offline deep-link navigation', async () => {
    const { listeners } = loadServiceWorker();
    let responsePromise: Promise<{ body: string }> | undefined;
    listeners.get('fetch')?.({
      request: {
        method: 'GET',
        url: 'https://civicpulse.test/?issue=issue-1&ward=S+Ward',
        mode: 'navigate',
      },
      respondWith: (promise: Promise<{ body: string }>) => {
        responsePromise = promise;
      },
      waitUntil: vi.fn(),
    });

    const response = await responsePromise;
    expect(response?.body).toBe('cached-shell');
  });
});
