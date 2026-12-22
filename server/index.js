const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { Server: SocketIOServer } = require('socket.io');
const { WebSocketServer } = require('ws');
const { TugOfWarEngine } = require('./gameEngine');
const { LiveBridgeManager } = require('./tiktokBridge');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: '*' }
});

const engine = new TugOfWarEngine();
const bridge = new LiveBridgeManager(engine);

// Inbound Bridge WebSocket Server (for external scripts / IndoFinity / custom forwarders)
// Connects at ws://<host>:<port>/ws/bridge
const inboundBridgeWss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const urlPath = (request.url || '').split('?')[0];
  if (urlPath === '/ws/bridge') {
    inboundBridgeWss.handleUpgrade(request, socket, head, (ws) => {
      inboundBridgeWss.emit('connection', ws, request);
    });
  }
});

inboundBridgeWss.on('connection', (ws) => {
  io.emit('bridge:log', {
    level: 'info',
    source: 'ws-bridge',
    message: 'Client eksternal terhubung ke /ws/bridge'
  });

  ws.send(JSON.stringify({ ok: true, message: 'Connected to TikTok Tug-of-War Bridge' }));

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString('utf8'));
      const result = bridge.ingestExternalMessage(msg, 'ws-bridge');
      ws.send(JSON.stringify({ ok: true, accepted: Boolean(result) }));
    } catch (err) {
      ws.send(JSON.stringify({ ok: false, error: err.message }));
    }
  });
});

// Forward engine & bridge events to all connected overlays and studio control panels
engine.on('tick', (tick) => io.emit('game:tick', tick));
engine.on('state', (snapshot) => io.emit('game:state', snapshot));
engine.on('config', (config) => io.emit('game:config', config));
engine.on('action', (record) => {
  io.emit('game:action', record);
  io.emit('game:leaderboards', {
    roundLeaderboard: engine.getSnapshot().roundLeaderboard,
    sessionLeaderboard: engine.getSnapshot().sessionLeaderboard
  });
});
engine.on('passiveChat', (chat) => io.emit('game:passiveChat', chat));
engine.on('victory', (payload) => io.emit('game:victory', payload));
engine.on('suddenDeath', (payload) => io.emit('game:suddenDeath', payload));
engine.on('roundReset', (payload) => io.emit('game:roundReset', payload));

bridge.on('status', (status) => io.emit('bridge:status', status));
bridge.on('log', (entry) => io.emit('bridge:log', { ...entry, timestamp: Date.now() }));

// Demo viewer generator for simulator
const SIM_USERS = [
  { uniqueId: 'rizky_garuda', nickname: 'Rizky 🔥', color: '#E63946' },
  { uniqueId: 'salsa_gemoy', nickname: 'Salsa Cantik', color: '#EC4899' },
  { uniqueId: 'bang_jago99', nickname: 'Bang Jago', color: '#F59E0B' },
  { uniqueId: 'dimas_pro', nickname: 'Dimas MVP', color: '#1D63ED' },
  { uniqueId: 'nabila_live', nickname: 'Nabila ✨', color: '#10B981' },
  { uniqueId: 'rehan_sultan', nickname: 'Sultan Rehan', color: '#0EA5E9' },
  { uniqueId: 'putri_awan', nickname: 'Putri Awan', color: '#F97316' },
  { uniqueId: 'bagas_gg', nickname: 'Bagas GG', color: '#14B8A6' }
];

function randomSimUser(customName) {
  if (customName && String(customName).trim()) {
    const clean = String(customName).trim();
    return {
      uniqueId: clean.toLowerCase().replace(/[^a-z0-9_]/g, '_') || 'penonton',
      nickname: clean,
      avatarUrl: ''
    };
  }
  const pick = SIM_USERS[Math.floor(Math.random() * SIM_USERS.length)];
  return { uniqueId: pick.uniqueId, nickname: pick.nickname, avatarUrl: '' };
}

// Auto-chaos simulator (for testing live stream traffic hands-free)
let autoSimTimer = null;
function setAutoSim(enabled) {
  if (autoSimTimer) {
    clearInterval(autoSimTimer);
    autoSimTimer = null;
  }
  if (enabled) {
    autoSimTimer = setInterval(() => {
      if (engine.state.status !== 'playing') return;
      const side = Math.random() < 0.5 ? 'left' : 'right';
      const user = randomSimUser();
      const roll = Math.random();
      if (roll < 0.42) {
        const gifts = engine.config[side].gifts;
        const gRoll = Math.random();
        const gift =
          gRoll < 0.58 ? gifts[0] : gRoll < 0.85 ? gifts[1] : gRoll < 0.97 ? gifts[2] : gifts[3];
        if (gift) {
          engine.handleGift({
            user,
            giftName: gift.name,
            giftId: gift.giftIds?.[0],
            diamondCount: gift.coins,
            repeatCount: gRoll < 0.58 ? Math.ceil(Math.random() * 3) : 1,
            teamOverride: side,
            source: 'simulator'
          });
        }
      } else if (roll < 0.68) {
        const kw = engine.config[side].keywords[0] || side;
        engine.handleChat({ user, comment: `${kw} gas menang!!`, teamOverride: side, source: 'simulator' });
      } else if (roll < 0.88) {
        engine.handleLike({ user, likeCount: 15, teamOverride: side, source: 'simulator' });
      } else {
        engine.handleFollow({ user, teamOverride: side, source: 'simulator' });
      }
    }, 850);
  }
  io.emit('sim:autoStatus', { enabled: Boolean(autoSimTimer) });
}

// Socket.IO handlers
io.on('connection', (socket) => {
  socket.emit('game:state', engine.getSnapshot());
  socket.emit('bridge:status', bridge.getStatus());
  socket.emit('sim:autoStatus', { enabled: Boolean(autoSimTimer) });

  socket.on('game:resetRound', (opts) => engine.resetRound(opts || {}));
  socket.on('game:togglePause', () => engine.togglePause());
  socket.on('game:applyPreset', (presetId) => engine.applyPreset(presetId));
  socket.on('game:updateConfig', (patch) => engine.updateConfig(patch));
  socket.on('sim:setAuto', ({ enabled }) => setAutoSim(Boolean(enabled)));

  socket.on('sim:trigger', (payload = {}) => {
    const user = randomSimUser(payload.nickname);
    const side = payload.side === 'left' || payload.side === 'right' ? payload.side : null;
    switch (payload.type) {
      case 'gift':
        engine.handleGift({
          user,
          giftName: payload.giftName || 'Mawar',
          giftId: payload.giftId,
          diamondCount: Number(payload.coins || 1),
          repeatCount: Number(payload.repeatCount || 1),
          teamOverride: side,
          source: 'simulator'
        });
        break;
      case 'chat':
        engine.handleChat({
          user,
          comment: payload.comment || (side ? engine.config[side].keywords[0] : 'api'),
          teamOverride: side,
          source: 'simulator'
        });
        break;
      case 'like':
        engine.handleLike({
          user,
          likeCount: Number(payload.likeCount || 15),
          teamOverride: side,
          source: 'simulator'
        });
        break;
      case 'follow':
        engine.handleFollow({ user, teamOverride: side, source: 'simulator' });
        break;
      case 'share':
        engine.handleShare({ user, teamOverride: side, source: 'simulator' });
        break;
      default:
        break;
    }
  });
});

// Favicon SVG (eliminates browser 404 noise)
app.get('/favicon.ico', (req, res) => {
  res.type('image/svg+xml');
  res.send(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#141822"/><path d="M5 16h22" stroke="#F5B700" stroke-width="3.5" stroke-linecap="round"/><circle cx="16" cy="16" r="5" fill="#E63946" stroke="#FFFFFF" stroke-width="2"/></svg>`
  );
});

// Pages
app.get('/', (req, res) => {
  res.sendFile(path.join(publicDir, 'studio.html'));
});

app.get('/control', (req, res) => {
  res.sendFile(path.join(publicDir, 'studio.html'));
});

app.get('/overlay', (req, res) => {
  res.sendFile(path.join(publicDir, 'overlay.html'));
});

// REST API
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    uptimeSec: Math.round(process.uptime()),
    status: engine.state.status,
    roundNumber: engine.state.roundNumber,
    bridges: bridge.getStatus()
  });
});

app.get('/api/state', (req, res) => {
  res.json({
    ...engine.getSnapshot(),
    bridges: bridge.getStatus(),
    autoSim: Boolean(autoSimTimer)
  });
});

app.post('/api/config', (req, res) => {
  const updated = engine.updateConfig(req.body || {});
  res.json({ ok: true, config: updated });
});

app.post('/api/preset/:presetId', (req, res) => {
  const ok = engine.applyPreset(req.params.presetId);
  if (!ok) return res.status(404).json({ ok: false, error: 'Preset tidak ditemukan' });
  res.json({ ok: true, config: engine.config });
});

app.post('/api/game/reset', (req, res) => {
  engine.resetRound({ clearScoreboard: Boolean(req.body?.clearScoreboard) });
  res.json({ ok: true, state: engine.state });
});

app.post('/api/game/pause', (req, res) => {
  const status = engine.togglePause();
  res.json({ ok: true, status });
});

// Direct TikTok Live Connect / Disconnect
app.post('/api/tiktok/connect', async (req, res) => {
  try {
    const status = await bridge.connectTikTok(req.body?.username, {
      apiKey: req.body?.apiKey
    });
    res.json({ ok: true, status });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message, status: bridge.getStatus() });
  }
});

app.post('/api/tiktok/disconnect', async (req, res) => {
  await bridge.disconnectTikTok();
  res.json({ ok: true, status: bridge.getStatus() });
});

// External WebSocket Bridge (TikFinity / IndoFinity) Connect / Disconnect
app.post('/api/bridge/ws/connect', async (req, res) => {
  try {
    const status = await bridge.connectExternalWs(req.body?.url, req.body?.provider || 'tikfinity');
    res.json({ ok: true, status });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message, status: bridge.getStatus() });
  }
});

app.post('/api/bridge/ws/disconnect', (req, res) => {
  bridge.disconnectExternalWs();
  res.json({ ok: true, status: bridge.getStatus() });
});

// Webhook endpoints for TikFinity, IndoFinity, Streamer.bot, or custom automation
function handleWebhookRequest(sourceName) {
  return (req, res) => {
    const merged = { ...(req.query || {}), ...(req.body && typeof req.body === 'object' ? req.body : {}) };
    const result = bridge.ingestExternalMessage(merged, sourceName);
    res.json({
      ok: true,
      source: sourceName,
      accepted: Boolean(result),
      event: result
    });
  };
}

app.all('/api/webhook/event', handleWebhookRequest('webhook'));
app.all('/api/webhook/tikfinity', handleWebhookRequest('tikfinity-webhook'));
app.all('/api/webhook/indofinity', handleWebhookRequest('indofinity-webhook'));

// Simulator REST trigger
app.post('/api/simulate', (req, res) => {
  const payload = req.body || {};
  const user = randomSimUser(payload.nickname);
  const side = payload.side === 'left' || payload.side === 'right' ? payload.side : null;
  let result = null;
  if (payload.type === 'gift') {
    result = engine.handleGift({
      user,
      giftName: payload.giftName || 'Mawar',
      giftId: payload.giftId,
      diamondCount: Number(payload.coins || 1),
      repeatCount: Number(payload.repeatCount || 1),
      teamOverride: side,
      source: 'simulator'
    });
  } else if (payload.type === 'chat') {
    result = engine.handleChat({
      user,
      comment: payload.comment || 'api',
      teamOverride: side,
      source: 'simulator'
    });
  } else if (payload.type === 'like') {
    result = engine.handleLike({
      user,
      likeCount: Number(payload.likeCount || 15),
      teamOverride: side,
      source: 'simulator'
    });
  } else if (payload.type === 'follow') {
    result = engine.handleFollow({ user, teamOverride: side, source: 'simulator' });
  } else if (payload.type === 'share') {
    result = engine.handleShare({ user, teamOverride: side, source: 'simulator' });
  }
  res.json({ ok: true, result });
});

server.listen(PORT, HOST, () => {
  console.log(`\n🔥 TikTok Live Tarik Tambang Server aktif!`);
  console.log(`   Studio Control : http://localhost:${PORT}/`);
  console.log(`   OBS Overlay 9:16: http://localhost:${PORT}/overlay`);
  console.log(`   Webhook Bridge : http://localhost:${PORT}/api/webhook/tikfinity`);
  console.log(`   WS Bridge      : ws://localhost:${PORT}/ws/bridge\n`);
});

process.on('SIGINT', async () => {
  setAutoSim(false);
  engine.destroy();
  await bridge.destroy();
  process.exit(0);
});
