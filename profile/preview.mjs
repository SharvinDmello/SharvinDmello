// Draws the profile from the current code on every page load and shows it on both GitHub themes
// at http://127.0.0.1:4173
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'profile', 'data', 'preview'); // ignored by git
const PORT = Number(process.env.PORT || 4173);

async function page() {
  await promisify(execFile)(process.execPath, [path.join(ROOT, 'profile', 'render.mjs')], { env: { ...process.env, OUT_DIR: OUT } });
  const readme = await readFile(path.join(OUT, 'README.md'), 'utf8');
  const panel = (bg) =>
    `<div style="background:${bg};padding:24px"><div style="max-width:896px;margin:auto">${readme}</div></div>`;
  return `<!doctype html><meta charset="utf-8"><title>Profile preview</title><style>body{margin:0}</style>${panel('#0d1117')}${panel('#fff')}`;
}

http
  .createServer(async (req, res) => {
    try {
      if (req.url === '/') {
        const html = await page();
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html);
      } else {
        const svg = await readFile(path.join(OUT, 'profile', 'cards', path.basename(req.url)));
        res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }).end(svg);
      }
    } catch (err) {
      if (req.url === '/') console.error(err);
      res.writeHead(req.url === '/' ? 500 : 404).end(req.url === '/' ? `Could not draw the page:\n${err.message}` : 'Not found');
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Preview: http://127.0.0.1:${PORT}`));
