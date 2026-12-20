import { defineConfig } from 'vite';

import fs from 'fs';
import path from 'path';

export default defineConfig({
  base: './',
  server: {
    watch: {
      ignored: [
        '**/.git/**',
        '**/.system_generated/**',
        '**/.gemini/**',
        '**/.agents/**',
        '**/scratch/**',
        '**/dist/**',
        '**/release/**',
        '**/old_files/**',
        '**/*.exe',
        '**/*.blockmap',
        '**/*.log',
        '**/*.dxf',
        '**/*.DXF',
        '**/node_modules/**'
      ]
    }
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        app: path.resolve(__dirname, 'app.html'),
        login: path.resolve(__dirname, 'login.html'),
        signup: path.resolve(__dirname, 'signup.html')
      }
    }
  }
});
