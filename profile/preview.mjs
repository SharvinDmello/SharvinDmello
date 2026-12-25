// Serves README.md on both GitHub themes at http://127.0.0.1:4173
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 4173);

async function page() {
  const readme = await readFile(path.join(ROOT, 'README.md'), 'utf8');
  const panel = (bg) =>
    `<div style="background:${bg};padding:24px"><div style="max-width:896px;margin:auto">${readme}</div></div>`;
  return `<!doctype html><meta charset="utf-8"><title>Profile preview</title><style>body{margin:0}</style>${panel('#0d1117')}${panel('#fff')}`;
}

http
  .createServer(async (req, res) => {
    try {
      if (req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(await page());
      } else {
        const svg = await readFile(path.join(ROOT, 'profile', 'cards', path.basename(req.url)));
        res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }).end(svg);
      }
    } catch {
      res.writeHead(404).end('Not found');
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Preview: http://127.0.0.1:${PORT}`));
