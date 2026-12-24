import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './', // GitHub Pages 하위 경로에서도 동작
  plugins: [react()],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
