const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const { PRESETS, createDefaultConfig } = require('./defaultConfig');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');

class TugOfWarEngine extends EventEmitter {
  constructor() {
    super();
    this.config = this._loadConfig();
    this.viewerTeams = new Map(); // uniqueId -> 'left' | 'right'
    this.sessionGifters = new Map(); // uniqueId -> stats
    this.roundGifters = new Map(); // uniqueId -> stats
    this.likeAccumulators = new Map(); // uniqueId -> remainder likes
    this.recentEvents = [];
    this.eventCounter = 0;

    this.state = {
      status: 'playing', // 'playing' | 'paused' | 'victory'
      roundNumber: 1,
      position: 0, // -100 (left wins) to +100 (right wins)
      velocity: 0,
      leftPower: 0,
      rightPower: 0,
      leftWins: 0,
      rightWins: 0,
      leftStreak: 0,
      rightStreak: 0,
      leftCombo: 0,
      rightCombo: 0,
      leftComboExpires: 0,
      rightComboExpires: 0,
      leftMultiplier: 1,
      rightMultiplier: 1,
      timeRemaining: this.config.rules.roundDurationSec,
      suddenDeath: false,
      winner: null,
      victoryCountdown: 0,
      totalGifts: 0,
      totalLikes: 0,
      totalChats: 0,
      totalFollows: 0,
      viewerCount: 0
    };

    this._lastTick = Date.now();
    this._tickInterval = setInterval(() => this._tick(), 50);
  }

  _loadConfig() {
    const defaults = createDefaultConfig();
    try {
      if (fs.existsSync(CONFIG_FILE)) {
        const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
        return this._mergeConfig(defaults, raw);
      }
    } catch (err) {
      console.warn('[GameEngine] Failed to read saved config, using defaults:', err.message);
    }
    return defaults;
  }

  _saveConfig() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf8');
    } catch (err) {
      console.warn('[GameEngine] Failed to save config:', err.message);
    }
  }

  _mergeConfig(base, patch) {
    const next = JSON.parse(JSON.stringify(base));
    if (!patch || typeof patch !== 'object') return next;
    for (const key of ['presetId', 'arenaTitle', 'subtitle']) {
      if (typeof patch[key] === 'string') next[key] = patch[key];
    }
    for (const side of ['left', 'right']) {
      if (patch[side] && typeof patch[side] === 'object') {
        next[side] = {
          ...next[side],
          ...patch[side],
          keywords: Array.isArray(patch[side].keywords) ? patch[side].keywords : next[side].keywords,
          gifts: Array.isArray(patch[side].gifts) ? patch[side].gifts : next[side].gifts
        };
      }
    }
    if (patch.rules && typeof patch.rules === 'object') {
      next.rules = { ...next.rules, ...patch.rules };
    }
    if (patch.overlay && typeof patch.overlay === 'object') {
      next.overlay = { ...next.overlay, ...patch.overlay };
    }
    return next;
  }

  getPresets() {
    return Object.values(PRESETS).map((p) => ({
      id: p.id,
      label: p.label,
      leftName: p.left.name,
      leftEmoji: p.left.emoji,
      leftColor: p.left.color,
      rightName: p.right.name,
      rightEmoji: p.right.emoji,
      rightColor: p.right.color
    }));
  }

  applyPreset(presetId) {
    const preset = PRESETS[presetId];
    if (!preset) return false;
    const cloned = JSON.parse(JSON.stringify(preset));
    this.config.presetId = cloned.id;
    this.config.arenaTitle = cloned.arenaTitle;
    this.config.subtitle = cloned.subtitle;
    this.config.left = cloned.left;
    this.config.right = cloned.right;
    this._saveConfig();
    this.emit('config', this.config);
    this.emit('state', this.getSnapshot());
    return true;
  }

  updateConfig(patch) {
    const prevDuration = this.config.rules.roundDurationSec;
    this.config = this._mergeConfig(this.config, patch);
    if (
      patch?.rules?.roundDurationSec &&
      patch.rules.roundDurationSec !== prevDuration &&
      this.state.leftPower === 0 &&
      this.state.rightPower === 0
    ) {
      this.state.timeRemaining = this.config.rules.roundDurationSec;
    }
    this._saveConfig();
    this.emit('config', this.config);
    this.emit('state', this.getSnapshot());
    return this.config;
  }

  setViewerCount(count) {
    const n = Number(count);
    if (!Number.isNaN(n) && n >= 0) {
      this.state.viewerCount = n;
    }
  }

  togglePause() {
    if (this.state.status === 'playing') {
      this.state.status = 'paused';
    } else if (this.state.status === 'paused') {
      this.state.status = 'playing';
      this._lastTick = Date.now();
    }
    this.emit('state', this.getSnapshot());
    return this.state.status;
  }

  resetRound({ clearScoreboard = false } = {}) {
    this.roundGifters.clear();
    this.state.status = 'playing';
    this.state.position = 0;
    this.state.velocity = 0;
    this.state.leftPower = 0;
    this.state.rightPower = 0;
    this.state.leftCombo = 0;
    this.state.rightCombo = 0;
    this.state.leftComboExpires = 0;
    this.state.rightComboExpires = 0;
    this.state.leftMultiplier = 1;
    this.state.rightMultiplier = 1;
    this.state.timeRemaining = this.config.rules.roundDurationSec;
    this.state.suddenDeath = false;
    this.state.winner = null;
    this.state.victoryCountdown = 0;

    if (clearScoreboard) {
      this.state.roundNumber = 1;
      this.state.leftWins = 0;
      this.state.rightWins = 0;
      this.state.leftStreak = 0;
      this.state.rightStreak = 0;
      this.state.totalGifts = 0;
      this.state.totalLikes = 0;
      this.state.totalChats = 0;
      this.state.totalFollows = 0;
      this.sessionGifters.clear();
      this.viewerTeams.clear();
      this.recentEvents = [];
    } else {
      this.state.roundNumber += 1;
    }

    this._lastTick = Date.now();
    this.emit('roundReset', { clearScoreboard, roundNumber: this.state.roundNumber });
    this.emit('state', this.getSnapshot());
  }

  _tick() {
    const now = Date.now();
    const dt = Math.min(0.25, (now - this._lastTick) / 1000);
    this._lastTick = now;

    // Expire combos
    if (this.state.leftCombo > 0 && now > this.state.leftComboExpires) {
      this.state.leftCombo = 0;
      this.state.leftMultiplier = 1;
    }
    if (this.state.rightCombo > 0 && now > this.state.rightComboExpires) {
      this.state.rightCombo = 0;
      this.state.rightMultiplier = 1;
    }

    if (this.state.status === 'victory') {
      if (this.config.rules.autoReset && this.state.victoryCountdown > 0) {
        this.state.victoryCountdown = Math.max(0, this.state.victoryCountdown - dt);
        if (this.state.victoryCountdown <= 0) {
          this.resetRound({ clearScoreboard: false });
          return;
        }
      }
      this.emit('tick', this.getCompactTick());
      return;
    }

    if (this.state.status !== 'playing') {
      return;
    }

    // Apply momentum physics to rope position
    if (Math.abs(this.state.velocity) > 0.01) {
      this.state.position += this.state.velocity * dt;
      // Exponential damping so big pulls travel smoothly and decelerate naturally
      const damping = Math.exp(-3.4 * dt);
      this.state.velocity *= damping;
    } else {
      this.state.velocity = 0;
    }

    // Round timer countdown
    if (this.config.rules.roundDurationSec > 0) {
      this.state.timeRemaining = Math.max(0, this.state.timeRemaining - dt);
      if (this.state.timeRemaining <= 0) {
        if (Math.abs(this.state.position) >= 1.5) {
          this._declareWinner(this.state.position < 0 ? 'left' : 'right', 'timeout');
          return;
        } else if (!this.state.suddenDeath) {
          this.state.suddenDeath = true;
          this.emit('suddenDeath', { roundNumber: this.state.roundNumber });
        }
      }
    }

    // Sudden death: first meaningful lead wins!
    if (this.state.suddenDeath && Math.abs(this.state.position) >= 12) {
      this._declareWinner(this.state.position < 0 ? 'left' : 'right', 'sudden_death');
      return;
    }

    // Check knockout win threshold
    if (this.state.position <= -100) {
      this.state.position = -100;
      this._declareWinner('left', 'knockout');
      return;
    }
    if (this.state.position >= 100) {
      this.state.position = 100;
      this._declareWinner('right', 'knockout');
      return;
    }

    this.emit('tick', this.getCompactTick());
  }

  _declareWinner(side, reason) {
    this.state.status = 'victory';
    this.state.winner = side;
    this.state.velocity = 0;
    this.state.victoryCountdown = this.config.rules.victoryCooldownSec;

    if (side === 'left') {
      this.state.leftWins += 1;
      this.state.leftStreak += 1;
      this.state.rightStreak = 0;
    } else {
      this.state.rightWins += 1;
      this.state.rightStreak += 1;
      this.state.leftStreak = 0;
    }

    const mvp = this._getTopList(this.roundGifters, 1)[0] || null;
    const payload = {
      winner: side,
      teamName: this.config[side].name,
      teamEmoji: this.config[side].emoji,
      teamColor: this.config[side].color,
      reason,
      roundNumber: this.state.roundNumber,
      mvp,
      leftWins: this.state.leftWins,
      rightWins: this.state.rightWins
    };

    this.emit('victory', payload);
    this.emit('state', this.getSnapshot());
  }

  _resolveGiftMapping(giftName = '', giftId = null) {
    const cleanName = String(giftName || '').trim().toLowerCase();
    const numericId = giftId != null ? Number(giftId) : null;

    for (const side of ['left', 'right']) {
      for (const gift of this.config[side].gifts) {
        if (numericId && Array.isArray(gift.giftIds) && gift.giftIds.includes(numericId)) {
          return { side, gift };
        }
        if (cleanName) {
          const allNames = [gift.key, gift.name, ...(gift.aliases || [])].map((s) =>
            String(s).toLowerCase()
          );
          if (allNames.some((alias) => cleanName === alias || cleanName.includes(alias))) {
            return { side, gift };
          }
        }
      }
    }
    return null;
  }

  _resolveChatTeam(comment = '') {
    const text = String(comment || '').trim().toLowerCase();
    if (!text) return null;
    const tokens = text.split(/[\s,.;!?]+/).filter(Boolean);

    const matchesSide = (keywords) => {
      for (const rawKw of keywords || []) {
        const kw = String(rawKw).trim().toLowerCase();
        if (!kw) continue;
        if (text === kw || tokens.includes(kw)) return true;
        if (kw.length >= 3 && text.includes(kw)) return true;
      }
      return false;
    };

    const leftMatch = matchesSide(this.config.left.keywords);
    const rightMatch = matchesSide(this.config.right.keywords);
    if (leftMatch && !rightMatch) return 'left';
    if (rightMatch && !leftMatch) return 'right';
    return null;
  }

  _pickAutoTeam(userId) {
    if (userId && this.viewerTeams.has(userId)) {
      return this.viewerTeams.get(userId);
    }
    // Slight underdog bias keeps rounds competitive and exciting!
    if (this.state.position > 15) return 'left';
    if (this.state.position < -15) return 'right';
    return Math.random() < 0.5 ? 'left' : 'right';
  }

  _computeComboMultiplier(comboCount) {
    if (comboCount >= 12) return 2.0;
    if (comboCount >= 7) return 1.5;
    if (comboCount >= 3) return 1.25;
    return 1.0;
  }

  _recordViewerStats(user, side, power, coins = 0, type = 'gift', count = 1) {
    const id = user.uniqueId || user.nickname || 'penonton';
    const updateMap = (map) => {
      const existing = map.get(id) || {
        uniqueId: id,
        nickname: user.nickname || id,
        avatarUrl: user.avatarUrl || '',
        team: side,
        totalPower: 0,
        totalCoins: 0,
        giftCount: 0,
        likeCount: 0
      };
      existing.nickname = user.nickname || existing.nickname;
      if (user.avatarUrl) existing.avatarUrl = user.avatarUrl;
      existing.team = side;
      existing.totalPower += Math.round(power);
      existing.totalCoins += Math.round(coins);
      if (type === 'gift') existing.giftCount += count;
      if (type === 'like') existing.likeCount += count;
      map.set(id, existing);
    };
    updateMap(this.roundGifters);
    updateMap(this.sessionGifters);
  }

  _applyPull({ side, basePower, type, user, label, detail, coins = 0, icon = 'bolt', count = 1, source = 'live' }) {
    if (this.state.status !== 'playing') return null;

    const now = Date.now();
    let multiplier = 1;
    let combo = 1;

    if (side === 'left') {
      this.state.leftCombo = now <= this.state.leftComboExpires ? this.state.leftCombo + 1 : 1;
      this.state.leftComboExpires = now + this.config.rules.comboWindowMs;
      this.state.leftMultiplier = this._computeComboMultiplier(this.state.leftCombo);
      multiplier = this.state.leftMultiplier;
      combo = this.state.leftCombo;
    } else {
      this.state.rightCombo = now <= this.state.rightComboExpires ? this.state.rightCombo + 1 : 1;
      this.state.rightComboExpires = now + this.config.rules.comboWindowMs;
      this.state.rightMultiplier = this._computeComboMultiplier(this.state.rightCombo);
      multiplier = this.state.rightMultiplier;
      combo = this.state.rightCombo;
    }

    const suddenBoost = this.state.suddenDeath ? 1.5 : 1.0;
    const rawPower = Math.round(basePower * multiplier * suddenBoost);
    const power = Math.min(this.config.rules.maxSingleHitPower * 2, Math.max(1, rawPower));

    // Direction: Left pulls negative (-), Right pulls positive (+)
    const dir = side === 'left' ? -1 : 1;

    // Velocity impulse + direct micro-shift for snappy visual feedback
    const scale = this.config.rules.ropeScale || 0.042;
    const velocityImpulse = Math.min(180, power * scale * 3.1);
    const instantShift = Math.min(28, power * scale * 0.45);

    this.state.position = Math.max(-100, Math.min(100, this.state.position + dir * instantShift));
    this.state.velocity += dir * velocityImpulse;

    if (side === 'left') {
      this.state.leftPower += power;
    } else {
      this.state.rightPower += power;
    }

    if (user.uniqueId) {
      this.viewerTeams.set(user.uniqueId, side);
    }
    this._recordViewerStats(user, side, power, coins, type, count);

    const tier =
      power >= 800 ? 'mega' : power >= 180 ? 'big' : power >= 45 ? 'medium' : 'small';

    const eventRecord = {
      id: ++this.eventCounter,
      timestamp: now,
      type,
      side,
      teamName: this.config[side].name,
      teamColor: this.config[side].color,
      power,
      coins,
      combo,
      multiplier,
      tier,
      icon,
      label,
      detail,
      source,
      user: {
        uniqueId: user.uniqueId || 'penonton',
        nickname: user.nickname || user.uniqueId || 'Penonton',
        avatarUrl: user.avatarUrl || ''
      }
    };

    this.recentEvents.unshift(eventRecord);
    if (this.recentEvents.length > 16) this.recentEvents.length = 16;

    this.emit('action', eventRecord);

    // Immediate knockout check if a mega gift slams past 100
    if (this.state.position <= -100) {
      this.state.position = -100;
      this._declareWinner('left', 'knockout');
    } else if (this.state.position >= 100) {
      this.state.position = 100;
      this._declareWinner('right', 'knockout');
    }

    return eventRecord;
  }

  handleGift({ user, giftName, giftId, diamondCount = 1, repeatCount = 1, teamOverride = null, source = 'live' }) {
    const qty = Math.max(1, Number(repeatCount) || 1);
    const coinsEach = Math.max(1, Number(diamondCount) || 1);
    const totalCoins = coinsEach * qty;
    this.state.totalGifts += qty;

    let side = teamOverride;
    let basePower = 0;
    let icon = 'gift';
    let displayName = giftName || 'Gift';

    const mapped = this._resolveGiftMapping(giftName, giftId);
    if (mapped) {
      if (!side) side = mapped.side;
      basePower = mapped.gift.power * qty;
      icon = mapped.gift.icon || 'gift';
      displayName = mapped.gift.name;
    } else {
      if (!side) side = this._pickAutoTeam(user?.uniqueId);
      basePower = Math.min(
        this.config.rules.maxSingleHitPower,
        Math.max(12, totalCoins * (this.config.rules.unlistedGiftCoinPower || 14))
      );
    }

    const label = qty > 1 ? `${displayName} x${qty}` : displayName;
    return this._applyPull({
      side,
      basePower,
      type: 'gift',
      user: user || {},
      label,
      detail: `${totalCoins} koin`,
      coins: totalCoins,
      icon,
      count: qty,
      source
    });
  }

  handleChat({ user, comment, teamOverride = null, source = 'live' }) {
    this.state.totalChats += 1;
    const side = teamOverride || this._resolveChatTeam(comment);
    if (!side) {
      // Emit passive chat event for studio log without moving rope
      this.emit('passiveChat', {
        user: {
          uniqueId: user?.uniqueId || 'penonton',
          nickname: user?.nickname || user?.uniqueId || 'Penonton',
          avatarUrl: user?.avatarUrl || ''
        },
        comment: String(comment || ''),
        timestamp: Date.now(),
        source
      });
      return null;
    }

    return this._applyPull({
      side,
      basePower: this.config.rules.chatPower || 8,
      type: 'chat',
      user: user || {},
      label: `Komen "${String(comment || '').slice(0, 22)}"`,
      detail: 'Gabung & Dorong',
      icon: 'chat',
      source
    });
  }

  handleLike({ user, likeCount = 1, teamOverride = null, source = 'live' }) {
    const likes = Math.max(1, Number(likeCount) || 1);
    this.state.totalLikes += likes;

    const uid = user?.uniqueId || 'anon';
    const perTrigger = Math.max(1, Number(this.config.rules.likesPerTrigger) || 5);
    const totalBuffered = (this.likeAccumulators.get(uid) || 0) + likes;
    const triggers = Math.floor(totalBuffered / perTrigger);
    this.likeAccumulators.set(uid, totalBuffered % perTrigger);

    // For simulator or single burst >= 1 when teamOverride is set, guarantee at least 1 trigger
    const effectiveTriggers = triggers > 0 ? triggers : source === 'simulator' ? 1 : 0;
    if (effectiveTriggers <= 0) return null;

    const side = teamOverride || this._pickAutoTeam(user?.uniqueId);
    const basePower = effectiveTriggers * (this.config.rules.likePower || 3);

    return this._applyPull({
      side,
      basePower,
      type: 'like',
      user: user || {},
      label: `${likes} Tap Like`,
      detail: 'Tap-Tap Layar',
      icon: 'like',
      count: likes,
      source
    });
  }

  handleFollow({ user, teamOverride = null, source = 'live' }) {
    this.state.totalFollows += 1;
    const side = teamOverride || this._pickAutoTeam(user?.uniqueId);
    return this._applyPull({
      side,
      basePower: this.config.rules.followPower || 35,
      type: 'follow',
      user: user || {},
      label: 'Follower Baru!',
      detail: 'Bonus Follow',
      icon: 'follow',
      source
    });
  }

  handleShare({ user, teamOverride = null, source = 'live' }) {
    const side = teamOverride || this._pickAutoTeam(user?.uniqueId);
    return this._applyPull({
      side,
      basePower: this.config.rules.sharePower || 20,
      type: 'share',
      user: user || {},
      label: 'Share Live!',
      detail: 'Bonus Share',
      icon: 'share',
      source
    });
  }

  _getTopList(map, limit = 5) {
    return Array.from(map.values())
      .sort((a, b) => b.totalPower - a.totalPower || b.totalCoins - a.totalCoins)
      .slice(0, limit);
  }

  getCompactTick() {
    return {
      status: this.state.status,
      position: Number(this.state.position.toFixed(2)),
      velocity: Number(this.state.velocity.toFixed(2)),
      leftPower: this.state.leftPower,
      rightPower: this.state.rightPower,
      leftCombo: this.state.leftCombo,
      rightCombo: this.state.rightCombo,
      leftMultiplier: this.state.leftMultiplier,
      rightMultiplier: this.state.rightMultiplier,
      timeRemaining: Number(this.state.timeRemaining.toFixed(1)),
      suddenDeath: this.state.suddenDeath,
      victoryCountdown: Number(this.state.victoryCountdown.toFixed(1)),
      viewerCount: this.state.viewerCount,
      totalGifts: this.state.totalGifts,
      totalLikes: this.state.totalLikes,
      totalChats: this.state.totalChats,
      totalFollows: this.state.totalFollows
    };
  }

  getSnapshot() {
    return {
      state: { ...this.state },
      config: this.config,
      presets: this.getPresets(),
      roundLeaderboard: this._getTopList(this.roundGifters, 5),
      sessionLeaderboard: this._getTopList(this.sessionGifters, 8),
      recentEvents: this.recentEvents
    };
  }

  destroy() {
    clearInterval(this._tickInterval);
  }
}

module.exports = { TugOfWarEngine };
