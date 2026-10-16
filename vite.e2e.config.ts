import { resolve } from 'node:path';
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';

// Injected services for browser tests. Never included in the normal build.
export default mergeConfig(
  base,
  defineConfig({
    envDir: false,
    build: {
      rolldownOptions: {
        input: {
          app: resolve(import.meta.dirname, 'index.html'),
          game: resolve(import.meta.dirname, 'e2e/fixtures/game.html'),
          accessAdmin: resolve(import.meta.dirname, 'e2e/fixtures/access-admin.html'),
        },
      },
    },
  }),
);
