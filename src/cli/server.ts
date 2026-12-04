import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import type { WrappedData } from '../shared/schema.ts';

const host = '127.0.0.1';
const contentTypes: Readonly<Record<string, string>> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

interface ServerOptions {
  webRoot: string;
  port?: number;
  idleMs?: number;
}

function send(response: ServerResponse, type: string, body: string | Buffer) {
  response.setHeader('Content-Type', type);
  response.end(body);
}

export async function startServer(
  data: WrappedData,
  { webRoot, port = 0, idleMs = 30 * 60_000 }: ServerOptions,
) {
  const token = randomBytes(32).toString('hex');
  const assetPrefix = `/assets/${token}/`;
  const html = (await readFile(join(webRoot, 'index.html'), 'utf8')).replaceAll(
    './assets/',
    assetPrefix,
  );
  const json = JSON.stringify(data);
  let idleTimer: NodeJS.Timeout | undefined;
  let origin: URL;
  const server = createServer((request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; font-src 'self' data:; img-src 'self' blob: data:; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
    );
    if (
      request.headers.host !== origin.host ||
      (request.headers.origin && request.headers.origin !== origin.origin) ||
      !request.url?.startsWith('/') ||
      request.url.startsWith('//')
    ) {
      response.writeHead(403).end();
      return;
    }

    if (!URL.canParse(request.url, origin)) {
      response.writeHead(403).end();
      return;
    }
    const url = new URL(request.url, origin);
    if (url.origin !== origin.origin) {
      response.writeHead(403).end();
      return;
    }
    const asset = url.pathname.startsWith(assetPrefix)
      ? url.pathname.slice(assetPrefix.length)
      : undefined;
    if (url.searchParams.get('t') !== token && asset === undefined) {
      response.writeHead(403).end();
      return;
    }

    const method = url.pathname === '/api/done' ? 'POST' : 'GET';
    if (request.method !== method) {
      response.writeHead(405, { Allow: method }).end();
      return;
    }
    if (url.pathname === '/api/done') {
      response.writeHead(204).end(stop);
    } else if (url.pathname === '/api/data') {
      resetIdle();
      send(response, 'application/json; charset=utf-8', json);
    } else if (url.pathname === '/') {
      resetIdle();
      send(response, 'text/html; charset=utf-8', html);
    } else {
      const name = asset ?? url.pathname.slice('/assets/'.length);
      if (!url.pathname.startsWith('/assets/') || !/^[\w.-]+$/u.test(name)) {
        response.writeHead(404).end();
        return;
      }
      const type = contentTypes[extname(name)];
      if (!type) {
        response.writeHead(404).end();
        return;
      }
      void readFile(join(webRoot, 'assets', name)).then(
        (body) => {
          if (server.listening) resetIdle();
          send(response, type, body);
        },
        () => response.writeHead(404).end(),
      );
    }
  });

  function stop() {
    clearTimeout(idleTimer);
    if (!server.listening) return;
    server.close();
    server.closeAllConnections();
  }

  function resetIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(stop, idleMs);
    idleTimer.unref();
  }

  const closed = new Promise<void>((resolve) => server.once('close', resolve));
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    stop();
    throw new Error('Could not determine the viewer port.');
  }
  origin = new URL(`http://${host}:${address.port}`);
  const url = new URL(origin);
  url.searchParams.set('t', token);
  resetIdle();
  return { url, stop, closed };
}
