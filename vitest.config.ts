import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    // IDE indexing / debugger sessions can slow jsdom setup significantly.
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
