import { spawnSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Vitest 4.1 loads two runtimes on Windows when the CLI path uses a lowercase
// drive letter (c:\...) while Vite normalizes to C:\. Tests that import from
// 'vitest' then fail at describe(). Re-run the same CLI with an uppercase drive.
const vitestDriveGuard = 'RIGBENCH_VITEST_UPPERCASE_DRIVE';
const vitestEntry = process.argv[1] ?? '';
if (
  process.platform === 'win32' &&
  process.env[vitestDriveGuard] !== '1' &&
  /(?:^|[\\/])vitest\.mjs$/i.test(vitestEntry) &&
  /^[a-z]:/.test(vitestEntry)
) {
  const uppercaseDrive = (value: string) =>
    /^[a-z]:/.test(value) ? value[0].toUpperCase() + value.slice(1) : value;
  const result = spawnSync(
    process.execPath,
    [...process.execArgv, uppercaseDrive(vitestEntry), ...process.argv.slice(2)],
    {
      stdio: 'inherit',
      cwd: uppercaseDrive(process.cwd()),
      env: { ...process.env, [vitestDriveGuard]: '1' },
    },
  );
  process.exit(result.status ?? 1);
}

export default defineConfig({
  // GitHub Pages serves the project site under /rigbench/. Local dev stays at /.
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
  test: {
    // The copied upstream tests rely on describe/test/expect globals.
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
});
