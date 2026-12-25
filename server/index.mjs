import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { relayFleet } from './fleet.ts';
import { handleAssistant } from './assistant.ts';

const page = new URL('../fleet.html', import.meta.url);
const assets = new Map([
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json']],
  ['/icon-192.png', ['icon-192.png', 'image/png']],
  ['/icon-512.png', ['icon-512.png', 'image/png']],
]);
const MAX_BODY = 2_000_000;

export function createAppServer() {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      if (['/', '/index.html', '/fleet.html'].includes(url.pathname) && ['GET', 'HEAD'].includes(req.method)) {
        const html = await readFile(page);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(req.method === 'HEAD' ? undefined : html);
        return;
      }
      if (assets.has(url.pathname) && ['GET', 'HEAD'].includes(req.method)) {
        const [file, type] = assets.get(url.pathname);
        const data = await readFile(new URL(`../public/${file}`, import.meta.url));
        res.writeHead(200, { 'Content-Type': type });
        res.end(req.method === 'HEAD' ? undefined : data);
        return;
      }
      if (!['/api/fleet', '/api/assistant'].includes(url.pathname)) {
        res.writeHead(404).end('Not found');
        return;
      }
      if (!['GET', 'POST'].includes(req.method) || (url.pathname === '/api/assistant' && req.method !== 'POST')) {
        res.writeHead(405).end('Method not allowed');
        return;
      }
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY) {
          res.writeHead(413).end('Request too large');
          return;
        }
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      const request = new Request(url, {
        method: req.method,
        headers: { 'Content-Type': req.headers['content-type'] || 'application/json' },
        ...(req.method === 'POST' ? { body } : {}),
      });
      const response = url.pathname === '/api/fleet'
        ? await relayFleet(request)
        : await handleAssistant(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      console.error('Request failed:', error.message);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, error: 'تعذر إكمال الطلب الآن' }));
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000);
  createAppServer().listen(port, '0.0.0.0', () => console.log(`Fleet GMC listening on port ${port}`));
}
