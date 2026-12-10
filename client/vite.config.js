import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Production security headers live in vercel.json; `vite preview` serves the
// same ones so the CSP can be tested locally against the real build.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
const securityHeaders = Object.fromEntries(
  vercel.headers[0].headers
    .filter(({ key }) => key !== 'Strict-Transport-Security') // HSTS on localhost is a footgun
    .map(({ key, value }) => [key, value]),
);

const apiProxy = { '/api': 'http://localhost:5000' };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The browser always calls /api on the app's own origin, so the session
  // cookie is first-party: Vite proxies it locally, Vercel rewrites it in prod.
  server: { port: 5173, proxy: apiProxy },
  preview: { port: 4173, proxy: apiProxy, headers: securityHeaders },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    css: false,
  },
});
