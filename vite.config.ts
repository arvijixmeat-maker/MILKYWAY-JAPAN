import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer'

/**
 * 투어 목록 화면의 JS 파일 이름을 index.html 에 적어 둔다. functions/[[path]].ts 가 /products 에서만 미리 받기 링크로 바꾼다 —
 * 메인 JS 가 돈 뒤에야 목록 파일을 찾아 받던 한 번의 왕복을 없앤다(2026-12-23).
 */
const tourListFiles = (): Plugin => ({
  name: 'mw-tour-list-files',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const chunks = Object.values(bundle ?? {}).filter((c) => c.type === 'chunk');
      const page = chunks.find((c) => c.facadeModuleId?.endsWith('/src/pages/TourProducts.tsx'));
      if (!page) throw new Error('TourProducts chunk not found (vite.config.ts tourListFiles)');
      const files: string[] = [];
      const add = (name: string) => {
        if (files.includes(name) || html.includes(`/${name}`)) return;
        files.push(name);
        chunks.find((c) => c.fileName === name)?.imports.forEach(add);
      };
      add(page.fileName);
      return [{ tag: 'meta', attrs: { name: 'mw-tour-list-files', content: files.map((f) => `/${f}`).join(' ') }, injectTo: 'head' }];
    },
  },
});

export default defineConfig({
  plugins: [
    react(),
    tourListFiles(),
    ViteImageOptimizer({
      png: { quality: 80 },
      jpeg: { quality: 80 },
      jpg: { quality: 80 },
      webp: { quality: 80 },
    }),
  ],
  // 로컬 개발: /api 요청을 로컬 Cloudflare Functions(wrangler pages dev, 8788)로 넘긴다.
  // 로컬 D1·R2(.wrangler/state)만 쓰므로 운영 데이터에는 영향이 없다.
  server: {
    proxy: {
      '/api': { target: 'http://127.0.0.1:8788', changeOrigin: false },
    },
  },
  build: {
    emptyOutDir: true,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-charts': ['recharts', '@fullcalendar/react', '@fullcalendar/core', '@fullcalendar/daygrid'],
          'vendor-utils': ['@tanstack/react-query', 'dexie', 'dexie-react-hooks'],
        }
      }
    }
  }
})
