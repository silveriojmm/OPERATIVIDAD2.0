/**
 * Simple static file server for the DN Z45 Dashboard
 * Serves the pure HTML/CSS/JS project from the project root
 * Usage: node serve.js  or  bun serve.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3001;
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

const CACHE_CONTROL = {
  '.html': 'no-cache',
  '.css': 'public, max-age=86400',
  '.js': 'public, max-age=86400',
  '.json': 'no-cache',
  '.png': 'public, max-age=604800',
  '.jpg': 'public, max-age=604800',
  '.svg': 'public, max-age=604800',
};

// Local development only. Serve explicitly enumerated public file types;
// never serve source control, dotfiles, scripts outside public directories or symlinks.
const isPublic = rel => /^(?:index\.html|robots\.txt|logo(?:-[a-z]+)?\.(?:png|svg)|(?:assets|css|js|data)\/[A-Za-z0-9_./-]+)$/.test(rel)
  && !rel.split('/').some(part => !part || part.startsWith('.'));
const server = http.createServer(async (req, res) => {
  const respond = (status, message, extra = {}) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...extra });
    res.end(req.method === 'HEAD' ? undefined : message);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return respond(405, 'Method not allowed', { Allow: 'GET, HEAD' });
  let rel;
  try {
    const raw = decodeURIComponent(req.url.split('?')[0]);
    if (raw.includes('\\') || raw.includes('\0') || !raw.startsWith('/')) return respond(400, 'Bad request');
    rel = raw === '/' ? 'index.html' : raw.slice(1);
  } catch (_) { return respond(400, 'Bad request'); }
  if (!isPublic(rel)) return respond(404, 'Not found');
  const fullPath = path.resolve(ROOT_DIR, rel);
  try {
    const real = await fs.promises.realpath(fullPath);
    const relative = path.relative(ROOT_DIR, real);
    if (relative !== rel || !isPublic(relative)) return respond(404, 'Not found');
    const info = await fs.promises.stat(real);
    if (!info.isFile()) return respond(404, 'Not found');
    const ext = path.extname(real).toLowerCase();
    const contentType = MIME_TYPES[ext];
    if (!contentType) return respond(404, 'Not found');
    const data = req.method === 'HEAD' ? undefined : await fs.promises.readFile(real);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'SAMEORIGIN',
      'Content-Security-Policy': "object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
    });
    res.end(data);
  } catch (err) {
    return respond(err.code === 'ENOENT' ? 404 : 500, err.code === 'ENOENT' ? 'Not found' : 'Internal server error');
  }
});
server.listen(PORT, '127.0.0.1', () => console.log('Servidor local: http://localhost:' + PORT));
