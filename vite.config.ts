import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const rawBase = process.env.VITE_BASE_PATH?.trim() || env.VITE_BASE_PATH?.trim();
  const base = rawBase ? `${rawBase.replace(/\/+$/, '')}/` : '/';
  const rawSiteUrl = process.env.VITE_SITE_URL?.trim() || env.VITE_SITE_URL?.trim();
  const siteUrl = rawSiteUrl ? rawSiteUrl.replace(/\/+$/, '') : '';

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      ...(siteUrl
        ? [
            {
              name: 'rewrite-seo-site-url',
              transformIndexHtml(html: string) {
                return html
                  .replace(
                    /(<link\s+rel="canonical"\s+href=")[^"]*(")/i,
                    `$1${siteUrl}/$2`
                  )
                  .replace(
                    /(<meta\s+property="og:url"\s+content=")[^"]*(")/i,
                    `$1${siteUrl}/$2`
                  )
                  .replace(
                    /(<meta\s+property="og:image"\s+content=")[^"]*(")/i,
                    `$1${siteUrl}/og-image.png$2`
                  )
                  .replace(
                    /(<meta\s+name="twitter:image"\s+content=")[^"]*(")/i,
                    `$1${siteUrl}/og-image.png$2`
                  );
              },
            },
          ]
        : []),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-16x16.png',
          'favicon-32x32.png',
          'icon.svg',
          'brand-icon.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: base,
          name: 'Dancing Java · 交互式后端架构图解',
          short_name: 'DancingJava',
          description: '纯前端本地运行的 K8s/JVM/Spring 生产配置体检器与 MySQL/jstack 诊断工具，配套 14 项核心原理实验与 51 篇工程速查附录。',
          lang: 'zh-CN',
          theme_color: '#022447',
          background_color: '#F7F8FA',
          display: 'standalone',
          orientation: 'any',
          start_url: base,
          scope: base,
          icons: [
            {src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
            {src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
            {src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
            {src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any'},
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json}'],
          globIgnores: ['**/node_modules/**/*', 'og-image.png', '404.html', 'assets/aistudio/**'],
          cleanupOutdatedCaches: true,
        },
        devOptions: {
          enabled: false,
        },
      }),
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
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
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
        '@': path.resolve(import.meta.dirname, '.'),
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
