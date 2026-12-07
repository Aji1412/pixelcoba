import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Rendering components are tested as pure logic; WebGL has no headless context here.
    passWithNoTests: false,
  },
});
