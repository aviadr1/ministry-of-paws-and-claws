#!/usr/bin/env node
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { CardGame } = require('./game');

const PORT = Number(process.env.PORT) || 3456;
const PUBLIC_DIR = path.join(__dirname, 'public');

function getLanIp() {
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    for (const iface of list || []) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return '127.0.0.1';
}

const LAN_URL = `http://${getLanIp()}:${PORT}`;
const clients = new Map(); // res -> { pid, shareUrl }

function getShareUrl(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'http';
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    return `${proto}://${host}`;
  }
  return LAN_URL;
}

function broadcast() {
  for (const [res, info] of clients.entries()) {
    try {
      const payload = JSON.stringify(game.getViewFor(info.pid, info.shareUrl));
      res.write(`data: ${payload}\n\n`);
    } catch {
      clients.delete(res);
    }
  }
}

const game = new CardGame(broadcast);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 200_000) { req.destroy(); reject(new Error('Body too large')); }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function serveFile(res, filePath) {
  let target = filePath;
  if (!fs.existsSync(target) && target.endsWith('.png')) {
    const jpg = target.slice(0, -4) + '.jpg';
    if (fs.existsSync(jpg)) target = jpg;
  }
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.jpg' || ext === '.png' ? 'public, max-age=3600' : 'no-store',
  });
  fs.createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  // SSE stream
  if (req.method === 'GET' && pathname === '/api/events') {
    const pid = url.searchParams.get('pid') || '';
    const shareUrl = getShareUrl(req);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
      Connection: 'keep-alive',
    });
    clients.set(res, { pid, shareUrl });
    res.write(`data: ${JSON.stringify(game.getViewFor(pid, shareUrl))}\n\n`);
    const keepalive = setInterval(() => {
      try { res.write(': ping\n\n'); } catch { clearInterval(keepalive); }
    }, 20000);
    req.on('close', () => {
      clearInterval(keepalive);
      clients.delete(res);
    });
    return;
  }

  // REST API
  if (pathname.startsWith('/api/')) {
    try {
      const body = req.method === 'POST' ? await readBody(req) : {};
      if (pathname === '/api/state') return sendJson(res, 200, game.getViewFor(url.searchParams.get('pid') || '', LAN_URL));
      if (pathname === '/api/join') return sendJson(res, 200, game.join(body.pid, body.name));
      if (pathname === '/api/add-bot') return sendJson(res, 200, game.addBot());
      if (pathname === '/api/remove-bot') return sendJson(res, 200, game.removeBot(body.id));
      if (pathname === '/api/config') return sendJson(res, 200, game.updateConfig(body));
      if (pathname === '/api/start') return sendJson(res, 200, game.startGame());
      if (pathname === '/api/reset') return sendJson(res, 200, game.resetToLobby());
      if (pathname === '/api/action') return sendJson(res, 200, game.handleAction(body.pid, body));
      if (pathname === '/api/defend') return sendJson(res, 200, game.handleDefend(body.pid, body));
      if (pathname === '/api/end-turn') return sendJson(res, 200, game.endTurn(body.pid));
      return sendJson(res, 404, { ok: false, error: 'Unknown API route' });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  // Shared cards.js
  if (pathname === '/cards.js') {
    return serveFile(res, path.join(__dirname, 'cards.js'));
  }

  // Static files
  const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
  return serveFile(res, path.join(PUBLIC_DIR, safePath));
});

const HOST = process.env.HOST || '0.0.0.0';   // set HOST=127.0.0.1 to keep it off the network
server.listen(PORT, HOST, () => {
  console.log(`Ministry of Paws & Claws LAN Server running!`);
  console.log(`  Local: http://localhost:${PORT}`);
  console.log(`  LAN:   ${LAN_URL}`);
});
