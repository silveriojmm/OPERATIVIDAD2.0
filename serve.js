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

const server = http.createServer((req, res) => {
  let filePath = req.url.split('?')[0];

  if (filePath === '/' || filePath === '') {
    filePath = '/index.html';
  }

  // Security: prevent directory traversal
  const fullPath = path.join(ROOT_DIR, filePath);
  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>404 - Not Found</h1><p>The requested resource was not found.</p>');
      } else if (err.code === 'EISDIR') {
        res.writeHead(302, { 'Location': filePath + '/index.html' });
        res.end();
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Internal Server Error');
      }
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const cacheControl = CACHE_CONTROL[ext] || 'no-cache';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  DN Z45 Dashboard Server`);
  console.log(`  Running on http://localhost:${PORT}`);
  console.log(`  Serving from: ${ROOT_DIR}`);
  console.log(`  Press Ctrl+C to stop\n`);
});
