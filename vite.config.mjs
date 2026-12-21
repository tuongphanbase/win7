/* eslint-disable import/no-extraneous-dependencies */
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import replace from '@rollup/plugin-replace';
import files from './build/plugins/files.mjs';

export default defineConfig({
  plugins: [
    vue(),
    files(),
    replace({
      preventAssignment: true,
      values: {
        'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
      },
    }),
  ],
  build: {
    // Every app and asset ships in one bundle on purpose (about 570 kB).
    chunkSizeWarningLimit: 700,
  },
  server: {
    fs: {
      // The file tree lives in folders named like drives ("src/C:/...").
      // Vite 3+ refuses to serve any path with a ":" in it while strict mode
      // is on, so the dev server would answer 403 for every app file.
      // Builds are not affected; this only loosens the local dev server,
      // the way Vite 2 behaved by default.
      strict: false,
    },
  },
  resolve: {
    alias: {
      '@': '/src/C:/Windows/system',
    },
  },
});
