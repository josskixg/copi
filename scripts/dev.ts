import { existsSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { runBuild } from './build';

const ROOT = process.cwd();

interface DevOptions {
  port: number;
  portExplicit: boolean;
  host: string;
}

function parseArgs(argv: string[]): DevOptions {
  let port = process.env.PORT ? Number(process.env.PORT) : 4173;
  let portExplicit = Boolean(process.env.PORT);
  let host = process.env.HOST ?? '127.0.0.1';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--port' || arg === '-p') {
      const next = argv[++i];
      if (!next) throw new Error(`Flag ${arg} membutuhkan nomor port, contoh: bun run dev -- --port 8080`);
      port = Number(next);
      portExplicit = true;
    } else if (arg.startsWith('--port=')) {
      port = Number(arg.slice('--port='.length));
      portExplicit = true;
    } else if (arg.startsWith('-p=')) {
      port = Number(arg.slice('-p='.length));
      portExplicit = true;
    } else if (arg === '--host' || arg === '-H') {
      const next = argv[++i];
      if (!next) throw new Error(`Flag ${arg} membutuhkan alamat host, contoh: --host 0.0.0.0`);
      host = next;
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length);
    }
  }

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Port tidak valid: "${port}". Gunakan angka 0–65535 (0 = pilih otomatis).`);
  }

  return { port, portExplicit, host };
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function startServer(port: number, hostname: string) {
  return Bun.serve({
    port,
    hostname,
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

      const relPath = url.pathname === '/' ? 'playground/index.html' : url.pathname.replace(/^\/+/, '');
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
}

const opts = parseArgs(process.argv.slice(2));
await runBuild();

let server: ReturnType<typeof startServer>;
try {
  server = startServer(opts.port, opts.host);
} catch (err) {
  if (!opts.portExplicit && err instanceof Error && /in use|EADDRINUSE/i.test(err.message)) {
    // Default port busy: fall back gracefully to an available ephemeral port
    console.warn(`Port ${opts.port} sedang dipakai, memilih port kosong otomatis...`);
    server = startServer(0, opts.host);
  } else {
    throw new Error(
      `Gagal membuka ${opts.host}:${opts.port} (${err instanceof Error ? err.message : String(err)}). Coba port lain: bun run dev -- --port 5173`,
    );
  }
}

const displayHost = opts.host === '0.0.0.0' ? 'localhost' : opts.host;
console.log(`Copi Dev Server running at:`);
console.log(`  Playground:  http://${displayHost}:${server.port}/`);
console.log(`  Standalone:  http://${displayHost}:${server.port}/dist/standalone/copi.min.js`);
console.log(`  Bookmarklet: http://${displayHost}:${server.port}/dist/bookmarklet/bookmarklet.html`);
console.log(`  (Custom port: bun run dev -- --port 8080 | LAN mobile: --host 0.0.0.0)`);
