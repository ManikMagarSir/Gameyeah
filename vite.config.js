import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: false,
  resolve: {
    alias: {
      'pixi.js': 'pixi.js',
      'pixi-filters': 'pixi-filters',
      'pixi-filters/bloom': 'pixi-filters',
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/ws': {
        target: 'ws://localhost:3000',
        ws: true,
      },
    },
  },
});
