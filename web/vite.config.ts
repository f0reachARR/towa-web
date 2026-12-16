import { fileURLToPath } from 'node:url';

import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// 開発では Vite が画面を出し、`/api` を towa-web (BFF) へ中継する。BFF の `--origin` に Vite の
// URL (http://localhost:5173) を入れると、Origin の確認もそのまま働く。
const bff = process.env.TOWA_WEB ?? 'http://127.0.0.1:7900';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    // ルートは src/routes のファイルから作る (routeTree.gen.ts)。react() より前に置く。
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
  server: {
    proxy: {
      '/api': { target: bff, ws: true },
    },
  },
});
