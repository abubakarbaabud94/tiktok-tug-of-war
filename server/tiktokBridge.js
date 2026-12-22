const EventEmitter = require('events');
const WebSocket = require('ws');
const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');

function extractUser(data = {}) {
  const u = data.user || data;
  const uniqueId =
    u.uniqueId ||
    u.unique_id ||
    u.username ||
    data.uniqueId ||
    data.username ||
    data.userId ||
    'penonton';
  const nickname =
    u.nickname ||
    u.displayName ||
    data.nickname ||
    uniqueId;
  const avatarUrl =
    u.profilePicture?.url?.[0] ||
    u.profilePicture?.urls?.[0] ||
    u.avatarThumb?.urlList?.[0] ||
    u.profilePictureUrl ||
    data.profilePictureUrl ||
    data.avatarUrl ||
    data.avatar ||
    '';

  return {
    uniqueId: String(uniqueId),
    nickname: String(nickname),
    avatarUrl: String(avatarUrl)
  };
}

class LiveBridgeManager extends EventEmitter {
  constructor(engine) {
    super();
    this.engine = engine;

    // Direct TikTokLiveConnection state
    this.tiktokConn = null;
    this.tiktokStatus = {
      connected: false,
      connecting: false,
      username: '',
      roomId: '',
      error: null
    };

    // External WebSocket Client (TikFinity Desktop ws://localhost:21213 / IndoFinity)
    this.externalWs = null;
    this.externalWsStatus = {
      connected: false,
      connecting: false,
      url: 'ws://localhost:21213/',
      provider: 'tikfinity',
      error: null
    };

    // Gift streak tracker to apply real-time deltas without double counting
    this.giftStreaks = new Map();
    this._streakCleanup = setInterval(() => {
      const cutoff = Date.now() - 15000;
      for (const [key, entry] of this.giftStreaks.entries()) {
        if (entry.updatedAt < cutoff) this.giftStreaks.delete(key);
      }
    }, 5000);
  }

  getStatus() {
    return {
      tiktok: { ...this.tiktokStatus },
      externalWs: { ...this.externalWsStatus }
    };
  }

  _emitStatus() {
    this.emit('status', this.getStatus());
  }

  async connectTikTok(username, options = {}) {
    const cleanUsername = String(username || '')
      .trim()
      .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '')
      .replace(/\/live.*$/i, '')
      .replace(/^@/, '')
      .trim();

    if (!cleanUsername) {
      throw new Error('Username TikTok tidak boleh kosong.');
    }

    await this.disconnectTikTok();

    this.tiktokStatus = {
      connected: false,
      connecting: true,
      username: cleanUsername,
      roomId: '',
      error: null
    };
    this._emitStatus();

    const connOptions = {
      processInitialData: false,
      enableExtendedGiftInfo: true,
      fetchRoomInfoOnConnect: true
    };
    if (options.apiKey && String(options.apiKey).trim()) {
      connOptions.apiKey = String(options.apiKey).trim();
    }

    const conn = new TikTokLiveConnection(cleanUsername, connOptions);
    this.tiktokConn = conn;

    conn.on(ControlEvent.DISCONNECTED, () => {
      if (this.tiktokConn !== conn) return;
      this.tiktokStatus.connected = false;
      this.tiktokStatus.connecting = false;
      this._emitStatus();
      this.emit('log', { level: 'warn', source: 'tiktok', message: `Terputus dari @${cleanUsername}` });
    });

    conn.on(ControlEvent.ERROR, (err) => {
      if (this.tiktokConn !== conn) return;
      const msg = err?.info || err?.message || String(err);
      this.tiktokStatus.error = msg;
      this._emitStatus();
      this.emit('log', { level: 'error', source: 'tiktok', message: `TikTok Error: ${msg}` });
    });

    conn.on(WebcastEvent.CHAT, (data) => {
      this.ingestNormalizedEvent('chat', data, 'tiktok');
    });

    conn.on(WebcastEvent.GIFT, (data) => {
      this.ingestNormalizedEvent('gift', data, 'tiktok');
    });

    conn.on(WebcastEvent.LIKE, (data) => {
      this.ingestNormalizedEvent('like', data, 'tiktok');
    });

    conn.on(WebcastEvent.FOLLOW, (data) => {
      this.ingestNormalizedEvent('follow', data, 'tiktok');
    });

    conn.on(WebcastEvent.SHARE, (data) => {
      this.ingestNormalizedEvent('share', data, 'tiktok');
    });

    conn.on(WebcastEvent.ROOM_USER, (data) => {
      if (data && typeof data.viewerCount !== 'undefined') {
        this.engine.setViewerCount(data.viewerCount);
      }
    });

    conn.on(WebcastEvent.STREAM_END, () => {
      this.emit('log', { level: 'warn', source: 'tiktok', message: `Live @${cleanUsername} telah berakhir.` });
    });

    try {
      const state = await conn.connect();
      this.tiktokStatus = {
        connected: true,
        connecting: false,
        username: cleanUsername,
        roomId: String(state?.roomId || conn.roomId || ''),
        error: null
      };
      this._emitStatus();
      this.emit('log', {
        level: 'info',
        source: 'tiktok',
        message: `Terhubung ke Live @${cleanUsername} (Room ${this.tiktokStatus.roomId || 'OK'})`
      });
      return this.getStatus();
    } catch (err) {
      const rawMsg = err?.message || String(err);
      let friendlyMsg = rawMsg;
      if (/offline|not live|UserOfflineError/i.test(rawMsg)) {
        friendlyMsg = `Akun @${cleanUsername} sedang tidak LIVE. Pastikan akun sedang live atau gunakan Mode Simulasi untuk tes.`;
      } else if (/rate limit|sign|429|captcha/i.test(rawMsg)) {
        friendlyMsg = `Koneksi dibatasi sign server TikTok (${rawMsg}). Kamu bisa masukkan EulerStream API Key opsional atau hubungkan lewat Bridge TikFinity / IndoFinity.`;
      }
      this.tiktokStatus = {
        connected: false,
        connecting: false,
        username: cleanUsername,
        roomId: '',
        error: friendlyMsg
      };
      this.tiktokConn = null;
      this._emitStatus();
      this.emit('log', { level: 'error', source: 'tiktok', message: friendlyMsg });
      throw new Error(friendlyMsg);
    }
  }

  async disconnectTikTok() {
    if (this.tiktokConn) {
      const conn = this.tiktokConn;
      this.tiktokConn = null;
      try {
        await conn.disconnect();
      } catch (_) {
        // ignore close errors
      }
    }
    this.tiktokStatus.connected = false;
    this.tiktokStatus.connecting = false;
    this.tiktokStatus.roomId = '';
    this._emitStatus();
  }

  connectExternalWs(url, provider = 'tikfinity') {
    const cleanUrl = String(url || '').trim();
    if (!/^wss?:\/\//i.test(cleanUrl)) {
      throw new Error('URL WebSocket harus diawali ws:// atau wss:// (contoh: ws://localhost:21213/)');
    }

    this.disconnectExternalWs();

    this.externalWsStatus = {
      connected: false,
      connecting: true,
      url: cleanUrl,
      provider,
      error: null
    };
    this._emitStatus();

    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(cleanUrl, { handshakeTimeout: 8000 });
      this.externalWs = ws;

      ws.on('open', () => {
        if (this.externalWs !== ws) return;
        this.externalWsStatus = {
          connected: true,
          connecting: false,
          url: cleanUrl,
          provider,
          error: null
        };
        this._emitStatus();
        this.emit('log', {
          level: 'info',
          source: provider,
          message: `Terhubung ke Bridge ${provider.toUpperCase()} (${cleanUrl})`
        });
        if (!settled) {
          settled = true;
          resolve(this.getStatus());
        }
      });

      ws.on('message', (raw) => {
        try {
          const parsed = JSON.parse(raw.toString('utf8'));
          this.ingestExternalMessage(parsed, provider);
        } catch (err) {
          this.emit('log', {
            level: 'warn',
            source: provider,
            message: `Payload WebSocket tidak valid JSON: ${err.message}`
          });
        }
      });

      ws.on('error', (err) => {
        const msg = `Gagal koneksi ke ${cleanUrl}: ${err.message}. Pastikan TikFinity / IndoFinity aktif & WebSocket server menyala.`;
        this.externalWsStatus.connected = false;
        this.externalWsStatus.connecting = false;
        this.externalWsStatus.error = msg;
        this._emitStatus();
        this.emit('log', { level: 'error', source: provider, message: msg });
        if (!settled) {
          settled = true;
          reject(new Error(msg));
        }
      });

      ws.on('close', () => {
        if (this.externalWs !== ws) return;
        this.externalWs = null;
        this.externalWsStatus.connected = false;
        this.externalWsStatus.connecting = false;
        this._emitStatus();
        this.emit('log', {
          level: 'warn',
          source: provider,
          message: `Bridge ${provider.toUpperCase()} terputus.`
        });
      });
    });
  }

  disconnectExternalWs() {
    if (this.externalWs) {
      const ws = this.externalWs;
      this.externalWs = null;
      try {
        ws.close();
      } catch (_) {
        // ignore
      }
    }
    this.externalWsStatus.connected = false;
    this.externalWsStatus.connecting = false;
    this._emitStatus();
  }

  /**
   * Normalizes payloads from TikFinity, IndoFinity, custom WebSockets, or HTTP Webhooks.
   */
  ingestExternalMessage(payload = {}, source = 'webhook') {
    if (!payload || typeof payload !== 'object') return null;

    // Support { event: 'gift', data: {...} }, { type: 'gift', payload: {...} }, or flat query/json
    const eventType = String(
      payload.event || payload.type || payload.eventName || payload.action || ''
    )
      .trim()
      .toLowerCase();
    const data =
      payload.data && typeof payload.data === 'object'
        ? payload.data
        : payload.payload && typeof payload.payload === 'object'
          ? payload.payload
          : payload;

    // Infer event if omitted
    let resolvedEvent = eventType;
    if (!resolvedEvent) {
      if (data.giftName || data.gift || data.giftId) resolvedEvent = 'gift';
      else if (data.comment || data.message || data.text) resolvedEvent = 'chat';
      else if (data.likeCount || data.likes) resolvedEvent = 'like';
      else if (data.viewerCount) resolvedEvent = 'roomuser';
    }

    return this.ingestNormalizedEvent(resolvedEvent, data, source);
  }

  ingestNormalizedEvent(eventType, data = {}, source = 'live') {
    const user = extractUser(data);
    const teamOverride =
      data.team === 'left' || data.team === 'right'
        ? data.team
        : data.side === 'left' || data.side === 'right'
          ? data.side
          : null;

    switch (eventType) {
      case 'gift': {
        const giftId =
          data.giftId ??
          data.gift?.giftId ??
          data.giftDetails?.giftId ??
          data.extendedGiftInfo?.id ??
          null;
        const giftName =
          data.giftDetails?.giftName ||
          data.extendedGiftInfo?.name ||
          data.giftName ||
          data.gift?.name ||
          data.gift ||
          'Gift';
        const diamondCount = Number(
          data.giftDetails?.diamondCount ??
            data.extendedGiftInfo?.diamond_count ??
            data.diamondCount ??
            data.coins ??
            1
        );
        const giftType = data.giftDetails?.giftType ?? data.giftType;
        const repeatCount = Math.max(1, Number(data.repeatCount || data.repeat || data.count || 1));
        const repeatEnd = Boolean(data.repeatEnd);

        // Delta deduplication for streakable TikTok gifts (giftType === 1)
        let effectiveDelta = repeatCount;
        if (source === 'tiktok' && Number(giftType) === 1) {
          const streakKey = `${user.uniqueId}:${giftId || giftName}:${data.groupId || 'combo'}`;
          const prev = this.giftStreaks.get(streakKey);
          const prevCount = prev ? prev.count : 0;
          effectiveDelta = repeatCount - prevCount;

          if (repeatEnd) {
            this.giftStreaks.delete(streakKey);
          } else {
            this.giftStreaks.set(streakKey, { count: Math.max(prevCount, repeatCount), updatedAt: Date.now() });
          }

          if (effectiveDelta <= 0) {
            return null; // Final repeatEnd echo with no new gifts
          }
        }

        return this.engine.handleGift({
          user,
          giftName,
          giftId,
          diamondCount,
          repeatCount: effectiveDelta,
          teamOverride,
          source
        });
      }

      case 'chat':
      case 'comment': {
        const comment = data.comment ?? data.message ?? data.text ?? '';
        return this.engine.handleChat({ user, comment, teamOverride, source });
      }

      case 'like':
      case 'likes': {
        const likeCount = Number(data.likeCount ?? data.likes ?? data.count ?? 1);
        return this.engine.handleLike({ user, likeCount, teamOverride, source });
      }

      case 'follow':
      case 'social_follow': {
        return this.engine.handleFollow({ user, teamOverride, source });
      }

      case 'share':
      case 'social_share': {
        return this.engine.handleShare({ user, teamOverride, source });
      }

      case 'roomuser':
      case 'room_user':
      case 'viewers': {
        if (typeof data.viewerCount !== 'undefined') {
          this.engine.setViewerCount(data.viewerCount);
        }
        return null;
      }

      default:
        return null;
    }
  }

  async destroy() {
    clearInterval(this._streakCleanup);
    await this.disconnectTikTok();
    this.disconnectExternalWs();
  }
}

module.exports = { LiveBridgeManager };
