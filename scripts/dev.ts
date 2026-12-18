import { existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { runBuild } from './build';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4173);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
};

await runBuild();

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    // Local mock API endpoint for testing Network tab & Replay
    if (url.pathname === '/api/ping') {
      const body = req.method === 'POST' ? await req.text() : null;
      return Response.json(
        {
          ok: true,
          method: req.method,
          receivedAt: new Date().toISOString(),
          echoHeaders: {
            authorization: req.headers.get('authorization'),
            cookie: req.headers.get('cookie'),
            'x-csrf-token': req.headers.get('x-csrf-token'),
          },
          echoBody: body,
        },
        {
          headers: {
            'Access-Control-Allow-Origin': '*',
            'X-Copi-Server': 'Bun-Dev',
          },
        },
      );
    }

    let relPath = url.pathname === '/' ? 'playground/index.html' : url.pathname.replace(/^\/+/, '');
    const filePath = resolve(ROOT, relPath);
    if (!filePath.startsWith(ROOT) || !existsSync(filePath)) {
      return new Response('Not Found', { status: 404 });
    }

    const file = Bun.file(filePath);
    const mime = MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
    return new Response(file, {
      headers: {
        'Content-Type': mime,
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
      },
    });
  },
});

console.log(`Copi Dev Server running at:`);
console.log(`  Playground:  http://localhost:${server.port}/`);
console.log(`  Standalone:  http://localhost:${server.port}/dist/standalone/copi.min.js`);
console.log(`  Bookmarklet: http://localhost:${server.port}/dist/bookmarklet/bookmarklet.html`);
