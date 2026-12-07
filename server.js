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

const GAME_KEY = process.env.GAME_KEY || '';          // set this when hosting online: everyone needs the invite link
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
const LAN_URL = PUBLIC_URL
  ? (GAME_KEY ? `${PUBLIC_URL}/?key=${encodeURIComponent(GAME_KEY)}` : PUBLIC_URL)
  : `http://${getLanIp()}:${PORT}`;
const crypto = require('crypto');
function authed(req, url) {
  if (!GAME_KEY) return true;
  const c = (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('pk='));
  const given = url.searchParams.get('key') || (c ? decodeURIComponent(c.slice(3)) : '');
  const a = Buffer.from(given), b = Buffer.from(GAME_KEY);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const clients = new Map(); // res -> pid
const BUILD_ID = String(Date.now());

function broadcast() {
  for (const [res, pid] of clients.entries()) {
    try {
      const payload = JSON.stringify({ ...game.getViewFor(pid, LAN_URL), buildId: BUILD_ID });
      res.write(`data: ${payload}\n\n`);
    } catch {
      clients.delete(res);
    }
  }
}

const game = new CardGame(broadcast);
game.connected = pid => { for (const p of clients.values()) if (p === pid) return true; return false; };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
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
    'Cache-Control': (ext === '.jpg' || ext === '.png' || ext === '.mp3') ? 'public, max-age=3600' : 'no-store',
  });
  fs.createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (!authed(req, url)) {
    res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('This table is private. Open the invite link you were given.');
  }
  if (GAME_KEY && url.searchParams.get('key')) {            // first visit via invite link: remember it, drop it from the URL
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    res.writeHead(302, { 'Set-Cookie': `pk=${encodeURIComponent(GAME_KEY)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${secure}`, Location: pathname });
    return res.end();
  }

  // SSE stream
  if (req.method === 'GET' && pathname === '/api/events') {
    const pid = url.searchParams.get('pid') || '';
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
      Connection: 'keep-alive',
    });
    clients.set(res, pid);
    game.touch(pid);
    res.write(`data: ${JSON.stringify(game.getViewFor(pid, LAN_URL))}\n\n`);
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
      if (pathname === '/api/settings') { game.touch(body.pid); return sendJson(res, 200, game.setSettings(body.pid, body)); }
      if (pathname === '/api/config') return sendJson(res, 200, game.updateConfig(body));
      if (pathname === '/api/start') return sendJson(res, 200, game.startGame());
      if (pathname === '/api/reset') return sendJson(res, 200, game.resetToLobby());
      if (pathname === '/api/action') { game.touch(body.pid, true); return sendJson(res, 200, game.handleAction(body.pid, body)); }
      if (pathname === '/api/takedown') { game.touch(body.pid, true); return sendJson(res, 200, game.handleTakedown(body.pid, body)); }
      if (pathname === '/api/takedown-pass') { game.touch(body.pid, true); return sendJson(res, 200, game.handleTakedownPass(body.pid)); }
      if (pathname === '/api/defend') { game.touch(body.pid, true); return sendJson(res, 200, game.handleDefend(body.pid, body)); }
      if (pathname === '/api/end-turn') { game.touch(body.pid, true); return sendJson(res, 200, game.endTurn(body.pid)); }
      if (pathname === '/api/emote') { game.touch(body.pid); return sendJson(res, 200, game.handleEmote(body.pid, body.emote)); }
      if (pathname === '/api/reinsert') { game.touch(body.pid, true); return sendJson(res, 200, game.handleReinsert(body.pid, body.spot)); }
      if (pathname === '/api/peek-action') { game.touch(body.pid, true); return sendJson(res, 200, game.handlePeekAction(body.pid, !!body.shuffle, body.order)); }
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
