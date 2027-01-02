import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const PRECACHE_EXTENSIONS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.png',
  '.svg',
  '.ico',
  '.webp',
  '.woff',
  '.woff2',
  '.webmanifest',
]);

function collectPrecacheAssets(dir: string, rootDir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectPrecacheAssets(fullPath, rootDir));
      continue;
    }
    const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
    if (
      relPath === 'sw.js' ||
      relPath.endsWith('.map') ||
      relPath.startsWith('assets/aistudio/')
    ) {
      continue;
    }
    if (PRECACHE_EXTENSIONS.has(path.extname(relPath).toLowerCase())) {
      results.push(`/${relPath}`);
    }
  }
  return results;
}

export function computePrecacheVersion(
  distDir: string,
  assetUrls: readonly string[],
): string {
  const hash = crypto.createHash('sha256');
  for (const url of assetUrls) {
    hash.update(url);
    const filePath = path.join(
      distDir,
      url === '/' ? 'index.html' : url.slice(1),
    );
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      hash.update(fs.readFileSync(filePath));
    }
  }
  return hash.digest('hex').slice(0, 12);
}

const CACHE_VERSION_PLACEHOLDER = `'__CIVICPULSE_CACHE_VERSION__'`;
const PRECACHE_URLS_PATTERN =
  /\/\*__CIVICPULSE_PRECACHE_URLS__\*\/\s*\[[\s\S]*?\];/;

export function injectSwPrecache(
  swSource: string,
  assetUrls: readonly string[],
  version: string,
): string {
  if (!swSource.includes(CACHE_VERSION_PLACEHOLDER)) {
    throw new Error(
      'Failed to inject service worker cache version: placeholder not found in sw.js',
    );
  }
  if (!PRECACHE_URLS_PATTERN.test(swSource)) {
    throw new Error(
      'Failed to inject service worker precache URLs: placeholder not found in sw.js',
    );
  }
  if (!assetUrls.includes('/index.html') || !assetUrls.includes('/manifest.webmanifest')) {
    throw new Error(
      'Failed to inject service worker precache URLs: required app shell files (/index.html, /manifest.webmanifest) are missing from dist/',
    );
  }
  if (assetUrls.includes('/sw.js')) {
    throw new Error(
      'Failed to inject service worker precache URLs: /sw.js must not be precached',
    );
  }

  return swSource
    .replace(CACHE_VERSION_PLACEHOLDER, JSON.stringify(version))
    .replace(PRECACHE_URLS_PATTERN, `${JSON.stringify(assetUrls, null, 2)};`);
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Injects built dist/ asset URLs and a deterministic version hash into
      // dist/sw.js so Vite-hashed bundles are precached without extra plugins.
      {
        name: 'inject-sw-precache',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const swPath = path.join(distDir, 'sw.js');
          if (!fs.existsSync(distDir)) {
            throw new Error(`Service worker injection failed: ${distDir} does not exist`);
          }
          if (!fs.existsSync(swPath)) {
            throw new Error(`Service worker injection failed: ${swPath} does not exist`);
          }

          const assetUrls = Array.from(
            new Set(['/', ...collectPrecacheAssets(distDir, distDir)]),
          ).sort();
          const version = computePrecacheVersion(distDir, assetUrls);
          const swSource = fs.readFileSync(swPath, 'utf8');
          const injected = injectSwPrecache(swSource, assetUrls, version);

          fs.writeFileSync(swPath, injected, 'utf8');
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
