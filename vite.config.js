import { defineConfig } from 'vite';

export default defineConfig({
  build: { target: 'esnext', chunkSizeWarningLimit: 2000, rollupOptions: { input: ['index.html', 'play.html', 'test.html'] } },
});
