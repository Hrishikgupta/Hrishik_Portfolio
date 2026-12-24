/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => {
  // A build is always a production build, whatever NODE_ENV the shell has. Tests keep their own value.
  if (command === 'build') process.env.NODE_ENV = 'production';
  return {
    base: '/Hrishik_Portfolio/',
    plugins: [react()],
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test-setup.ts'],
      exclude: ['node_modules/**', 'dist/**', '.checks/**'], // scratch scripts in .checks are not part of the project's tests
    },
  };
});
