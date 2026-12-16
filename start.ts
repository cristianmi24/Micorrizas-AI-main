import express from 'express';
import { createServer } from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createApp, ensureDatabaseSchema } from './server';
import vercelConfig from './vercel.json';

async function startServer() {
  await ensureDatabaseSchema();
  const app = createApp();
  const server = createServer(app);
  const port = Number(process.env.PORT || '3000');

  if (process.env.NODE_ENV === 'production') {
    const dist = path.join(process.cwd(), 'dist');
    const headers = Object.fromEntries(vercelConfig.headers[0].headers.map(({ key, value }) => [key, value]));
    app.use((_req, res, next) => { res.set(headers); next(); });
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`[Micorrizas AI] http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  console.error('[Micorrizas AI] Error de inicio:', error.message);
  process.exit(1);
});
