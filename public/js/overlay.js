(function () {
  const params = new URLSearchParams(window.location.search);
  const queryBg = params.get('bg'); // 'arena' | 'transparent' | 'chroma'
  const showSafeZone = params.get('safezone') === '1';
  const startMuted = params.get('muted') === '1';

  if (showSafeZone) {
    document.getElementById('safeZoneOverlay').hidden = false;
  }

  // DOM References
  const el = {
    roundNumber: document.getElementById('roundNumber'),
    timerBox: document.getElementById('timerBox'),
    timerLabel: document.getElementById('timerLabel'),
    timerValue: document.getElementById('timerValue'),
    leftWins: document.getElementById('leftWins'),
    rightWins: document.getElementById('rightWins'),
    arenaTitle: document.getElementById('arenaTitle'),
    arenaSubtitle: document.getElementById('arenaSubtitle'),
    leftPlate: document.getElementById('leftPlate'),
    rightPlate: document.getElementById('rightPlate'),
    leftEmoji: document.getElementById('leftEmoji'),
    rightEmoji: document.getElementById('rightEmoji'),
    leftName: document.getElementById('leftName'),
    rightName: document.getElementById('rightName'),
    leftPower: document.getElementById('leftPower'),
    rightPower: document.getElementById('rightPower'),
    leftComboBadge: document.getElementById('leftComboBadge'),
    rightComboBadge: document.getElementById('rightComboBadge'),
    leftStreakBadge: document.getElementById('leftStreakBadge'),
    rightStreakBadge: document.getElementById('rightStreakBadge'),
    leftPct: document.getElementById('leftPct'),
    rightPct: document.getElementById('rightPct'),
    leftFill: document.getElementById('leftFill'),
    rightFill: document.getElementById('rightFill'),
    balancePin: document.getElementById('balancePin'),
    leftKeywords: document.getElementById('leftKeywords'),
    rightKeywords: document.getElementById('rightKeywords'),
    leftGiftList: document.getElementById('leftGiftList'),
    rightGiftList: document.getElementById('rightGiftList'),
    followRuleLabel: document.getElementById('followRuleLabel'),
    shareRuleLabel: document.getElementById('shareRuleLabel'),
    giftGuideSection: document.getElementById('giftGuideSection'),
    leaderboardSection: document.getElementById('leaderboardSection'),
    leaderboardList: document.getElementById('leaderboardList'),
    viewerCounter: document.getElementById('viewerCounter'),
    tickerSection: document.getElementById('tickerSection'),
    tickerContent: document.getElementById('tickerContent'),
    megaBanner: document.getElementById('megaBanner'),
    megaAvatar: document.getElementById('megaAvatar'),
    megaUser: document.getElementById('megaUser'),
    megaCallout: document.getElementById('megaCallout'),
    megaIcon: document.getElementById('megaIcon'),
    pausedBanner: document.getElementById('pausedBanner'),
    victoryModal: document.getElementById('victoryModal'),
    victoryCard: document.getElementById('victoryCard'),
    victoryRound: document.getElementById('victoryRound'),
    victoryEmoji: document.getElementById('victoryEmoji'),
    victoryTeamName: document.getElementById('victoryTeamName'),
    victoryReason: document.getElementById('victoryReason'),
    victoryMvpBox: document.getElementById('victoryMvpBox'),
    victoryMvpAvatar: document.getElementById('victoryMvpAvatar'),
    victoryMvpName: document.getElementById('victoryMvpName'),
    victoryMvpPower: document.getElementById('victoryMvpPower'),
    victoryCountdown: document.getElementById('victoryCountdown'),
    muteBtn: document.getElementById('muteBtn'),
    canvas: document.getElementById('arenaCanvas')
  };

  // Audio unlock & mute button
  let localMuted = startMuted;
  window.GameSFX.setSettings({ enabled: !localMuted });
  el.muteBtn.textContent = localMuted ? '🔇' : '🔊';

  document.addEventListener('pointerdown', () => window.GameSFX.unlock(), { once: true });
  el.muteBtn.addEventListener('click', () => {
    localMuted = !localMuted;
    window.GameSFX.setSettings({ enabled: !localMuted });
    el.muteBtn.textContent = localMuted ? '🔇' : '🔊';
    if (!localMuted) window.GameSFX.unlock();
  });

  // Live state synchronized from server
  let currentConfig = null;
  let serverPos = 0;
  let serverVel = 0;
  let displayPos = 0;
  let gameStatus = 'playing';
  let winnerSide = null;
  let leftColor = '#E63946';
  let rightColor = '#1D63ED';

  // Per-team living character states
  function createTeamFx() {
    return {
      auraLevel: 0, // 0=none, 1=surge, 2=super, 3=titan
      auraUntil: 0,
      stunUntil: 0,
      flinchUntil: 0,
      cheerUntil: 0,
      jumpTime: 0,
      launchTime: 0,
      launchDur: 1.15,
      bubble: null // { text, until, style }
    };
  }
  const teamFx = { left: createTeamFx(), right: createTeamFx() };

  // Rich 4-Tier Spectacle VFX Pools
  let screenShake = 0;
  let ropeVibration = 0;
  let hitFlash = 0;
  let hitFlashColor = '#FFFFFF';
  let cinematicUntil = 0;
  let speedLinesUntil = 0;
  let speedLinesColor = '#F5B700';
  let lastMegaAt = 0;
  let megaBannerTimeout = null;
  let victoryDelayTimer = null;

  const avatarCache = new Map();
  const avatarOrbs = [];
  const particles = [];
  const floatTexts = [];
  const confetti = [];
  const shockwaves = [];
  const lightnings = [];
  const projectiles = [];
  const helpers = []; // Viewer Avatar Rope Champions!
  const summons = []; // Tier 4 Giant Lion Spirit / Galaxy Laser Vortex!
  const meteors = [];
  const goldCoins = [];
  const dustPuffs = [];

  const LINES = {
    t1Cheer: ['GASS!', 'TARIK!', 'MANTAP!', 'THANK YOU!', 'LANJUT!'],
    t2Surge: ['POWER UP!!', 'GASPOL!!', 'KUAT BANGET!', 'AURA ON!'],
    t2Enemy: ['EH BERAT!!', 'WADUH!', 'TAHAN!!'],
    t3Super: ['SUPER MODE!!', 'HANTAM!!', 'MAMPUS LU!!', 'TERIMA INI!!'],
    t3Enemy: ['AMPUN!!', 'PUSING!!', 'KELEMPAR!!', 'TOLONG!!'],
    t4Sultan: ['SULTAN DATANG!!', 'TITAN MODE!!', 'AUTO MENANG!!', 'RATAKAN!!'],
    t4Enemy: ['SULTAN AMPUN!!', 'TERBAAAANG!!', 'KABURRR!!', 'HANCUR!!']
  };

  function pickLine(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function formatNumber(n) {
    return Math.round(Number(n) || 0).toLocaleString('id-ID');
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function getInitials(name) {
    const clean = String(name || 'P')
      .replace(/^@/, '')
      .replace(/[^\p{L}\p{N}\s_]/gu, '')
      .trim();
    const parts = clean.split(/[\s_]+/).filter(Boolean);
    if (parts.length >= 2) {
      return (Array.from(parts[0])[0] + Array.from(parts[1])[0]).toUpperCase();
    }
    const chars = Array.from(clean);
    return (chars.slice(0, 2).join('') || 'PN').toUpperCase();
  }

  function hashColor(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    const palette = ['#E63946', '#1D63ED', '#D97706', '#059669', '#0284C7', '#EA580C', '#DB2777'];
    return palette[Math.abs(h) % palette.length];
  }

  function getAvatarImage(url) {
    if (!url) return null;
    if (avatarCache.has(url)) {
      const entry = avatarCache.get(url);
      return entry.loaded ? entry.img : null;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const entry = { img, loaded: false };
    avatarCache.set(url, entry);
    img.onload = () => {
      entry.loaded = true;
    };
    img.onerror = () => {
      entry.loaded = false;
    };
    img.src = url;
    return null;
  }

  function renderAvatarHtml(user) {
    if (user && user.avatarUrl) {
      return `<img src="${escapeHtml(user.avatarUrl)}" alt="" onerror="this.remove()" />`;
    }
    return escapeHtml(getInitials(user?.nickname || user?.uniqueId));
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyBackgroundMode(mode) {
    const resolved = queryBg || mode || 'arena';
    document.body.classList.remove('bg-arena', 'bg-transparent', 'bg-chroma');
    document.body.classList.add(`bg-${resolved}`);
  }

  function applyConfig(cfg) {
    if (!cfg) return;
    currentConfig = cfg;
    leftColor = cfg.left.color || '#E63946';
    rightColor = cfg.right.color || '#1D63ED';

    document.documentElement.style.setProperty('--left-color', leftColor);
    document.documentElement.style.setProperty('--left-dark', cfg.left.colorDark || leftColor);
    document.documentElement.style.setProperty('--right-color', rightColor);
    document.documentElement.style.setProperty('--right-dark', cfg.right.colorDark || rightColor);

    el.arenaTitle.textContent = cfg.arenaTitle || 'TARIK TAMBANG LIVE';
    el.arenaSubtitle.textContent = cfg.subtitle || 'KIRIM GIFT & KOMEN UNTUK MENANG!';
    el.leftEmoji.textContent = cfg.left.emoji || '🔥';
    el.leftName.textContent = cfg.left.name || 'TIM KIRI';
    el.rightEmoji.textContent = cfg.right.emoji || '❄️';
    el.rightName.textContent = cfg.right.name || 'TIM KANAN';

    el.leftKeywords.textContent = (cfg.left.keywords || []).slice(0, 2).join(' / ');
    el.rightKeywords.textContent = (cfg.right.keywords || []).slice(0, 2).join(' / ');
    el.followRuleLabel.textContent = `➕ Follow +${cfg.rules?.followPower ?? 35}`;
    el.shareRuleLabel.textContent = `↗️ Share +${cfg.rules?.sharePower ?? 20}`;

    renderGiftRows(el.leftGiftList, cfg.left.gifts || [], 'left');
    renderGiftRows(el.rightGiftList, cfg.right.gifts || [], 'right');

    applyBackgroundMode(cfg.overlay?.backgroundMode);
    el.giftGuideSection.hidden = cfg.overlay?.showGiftGuide === false;
    el.leaderboardSection.hidden = cfg.overlay?.showLeaderboard === false;
    el.tickerSection.hidden = cfg.overlay?.showTicker === false;

    if (!localMuted && cfg.rules) {
      window.GameSFX.setSettings({
        enabled: cfg.rules.enableSfx !== false,
        volume: typeof cfg.rules.sfxVolume === 'number' ? cfg.rules.sfxVolume : 0.75
      });
    }
  }

  function renderGiftRows(container, gifts, side) {
    container.innerHTML = gifts
      .slice(0, 4)
      .map(
        (g) => `
      <div class="gift-row" data-side="${side}" data-gift-key="${escapeHtml(g.key || g.name)}">
        <span class="gift-row-icon">${window.GameIcons.getGiftIconSvg(g.icon)}</span>
        <span class="gift-row-name">${escapeHtml(g.name)}</span>
        <span class="gift-row-power">+${formatNumber(g.power)}</span>
      </div>`
      )
      .join('');
  }

  function flashGiftRow(side, iconKey) {
    const list = side === 'left' ? el.leftGiftList : el.rightGiftList;
    const rows = list.querySelectorAll('.gift-row');
    const gifts = currentConfig?.[side]?.gifts || [];
    const idx = gifts.findIndex((g) => g.icon === iconKey || g.key === iconKey);
    const target = idx >= 0 ? rows[idx] : null;
    if (target) {
      target.classList.remove('flash');
      void target.offsetWidth;
      target.classList.add('flash');
      setTimeout(() => target.classList.remove('flash'), 420);
    }
  }

  function updateBalanceUI(pos) {
    const leftPct = Math.max(0, Math.min(100, Math.round(50 - pos / 2)));
    const rightPct = 100 - leftPct;
    const pinLeft = Math.max(2, Math.min(98, 50 + pos / 2));

    el.leftPct.textContent = `${leftPct}%`;
    el.rightPct.textContent = `${rightPct}%`;
    el.leftFill.style.width = `${pinLeft}%`;
    el.rightFill.style.width = `${100 - pinLeft}%`;
    el.balancePin.style.left = `${pinLeft}%`;
  }

  function updateTimerUI(timeRemaining, suddenDeath) {
    el.timerBox.classList.toggle('sudden-death', Boolean(suddenDeath));
    el.timerBox.classList.toggle('urgent', !suddenDeath && timeRemaining > 0 && timeRemaining <= 15);
    if (suddenDeath) {
      el.timerLabel.textContent = 'SUDDEN DEATH';
      el.timerValue.textContent = '1.5x!';
    } else {
      el.timerLabel.textContent = 'WAKTU';
      el.timerValue.textContent = formatTime(timeRemaining);
    }
  }

  function updateComboUI(state) {
    if (state.leftCombo >= 3 && state.leftMultiplier > 1) {
      el.leftComboBadge.hidden = false;
      el.leftComboBadge.textContent = `COMBO x${state.leftMultiplier}`;
    } else {
      el.leftComboBadge.hidden = true;
    }

    if (state.rightCombo >= 3 && state.rightMultiplier > 1) {
      el.rightComboBadge.hidden = false;
      el.rightComboBadge.textContent = `COMBO x${state.rightMultiplier}`;
    } else {
      el.rightComboBadge.hidden = true;
    }
  }

  function renderLeaderboard(list) {
    if (!Array.isArray(list) || list.length === 0) {
      el.leaderboardList.innerHTML = `<div class="lb-empty">Belum ada aksi — jadilah MVP pertama!</div>`;
      return;
    }
    el.leaderboardList.innerHTML = list
      .slice(0, 3)
      .map((item, idx) => {
        const bg = hashColor(item.uniqueId || item.nickname);
        const sideCls = item.team === 'right' ? 'right' : 'left';
        return `
        <div class="lb-card rank-${idx + 1}">
          <span class="lb-rank">#${idx + 1}</span>
          <div class="lb-avatar ${sideCls}" style="background:${bg}">${renderAvatarHtml(item)}</div>
          <div class="lb-meta">
            <span class="lb-name">${escapeHtml(item.nickname)}</span>
            <span class="lb-score">+${formatNumber(item.totalPower)}</span>
          </div>
        </div>`;
      })
      .join('');
  }

  function applyFullState(snapshot) {
    if (!snapshot) return;
    applyConfig(snapshot.config);
    const s = snapshot.state;
    gameStatus = s.status;
    winnerSide = s.winner || null;
    serverPos = s.position;
    serverVel = s.velocity;

    el.roundNumber.textContent = String(s.roundNumber);
    el.leftWins.textContent = String(s.leftWins);
    el.rightWins.textContent = String(s.rightWins);
    el.leftPower.textContent = formatNumber(s.leftPower);
    el.rightPower.textContent = formatNumber(s.rightPower);

    el.leftStreakBadge.hidden = !(s.leftStreak >= 2);
    el.leftStreakBadge.textContent = `STREAK x${s.leftStreak}`;
    el.rightStreakBadge.hidden = !(s.rightStreak >= 2);
    el.rightStreakBadge.textContent = `STREAK x${s.rightStreak}`;

    el.pausedBanner.hidden = s.status !== 'paused';
    if (s.status !== 'victory') {
      clearTimeout(victoryDelayTimer);
      el.victoryModal.hidden = true;
    }

    if (s.viewerCount > 0) {
      el.viewerCounter.hidden = false;
      el.viewerCounter.textContent = `👁 ${formatNumber(s.viewerCount)}`;
    } else {
      el.viewerCounter.hidden = true;
    }

    updateTimerUI(s.timeRemaining, s.suddenDeath);
    updateComboUI(s);
    updateBalanceUI(s.position);
    renderLeaderboard(snapshot.roundLeaderboard);

    if (Array.isArray(snapshot.recentEvents) && snapshot.recentEvents.length > 0) {
      const latest = snapshot.recentEvents[0];
      el.tickerContent.innerHTML = `
        <div class="ticker-left">
          <span class="ticker-team-dot" style="background:${latest.teamColor}"></span>
          <span class="ticker-user">${escapeHtml(latest.user.nickname)}</span>
          <span class="ticker-label">${escapeHtml(latest.label)}</span>
        </div>
        <span class="ticker-power">+${formatNumber(latest.power)}</span>
      `;
    }
  }

  function applyTick(tick) {
    gameStatus = tick.status;
    serverPos = tick.position;
    serverVel = tick.velocity;

    el.leftPower.textContent = formatNumber(tick.leftPower);
    el.rightPower.textContent = formatNumber(tick.rightPower);
    updateTimerUI(tick.timeRemaining, tick.suddenDeath);
    updateComboUI(tick);
    updateBalanceUI(tick.position);

    if (tick.status === 'victory') {
      el.victoryCountdown.textContent = String(Math.ceil(tick.victoryCountdown));
    }
    if (tick.viewerCount > 0) {
      el.viewerCounter.hidden = false;
      el.viewerCounter.textContent = `👁 ${formatNumber(tick.viewerCount)}`;
    }
  }

  function showMegaBanner(action) {
    const isSultan = action.tier === 'mega';
    el.megaBanner.classList.toggle('sultan', isSultan);
    el.megaAvatar.innerHTML = renderAvatarHtml(action.user);
    el.megaAvatar.style.background = action.teamColor;
    el.megaUser.textContent = isSultan
      ? `👑 SULTAN ALERT! ${action.user.nickname} • ${action.teamName}`
      : `⚡ SUPER GIFT! ${action.user.nickname} • ${action.teamName}`;
    el.megaCallout.textContent = `${action.label.toUpperCase()} (+${formatNumber(action.power)} PWR)`;
    el.megaIcon.innerHTML = window.GameIcons.getGiftIconSvg(action.icon);
    el.megaBanner.hidden = false;
    clearTimeout(megaBannerTimeout);
    megaBannerTimeout = setTimeout(() => {
      el.megaBanner.hidden = true;
    }, isSultan ? 4400 : 2600);
  }

  // ==============================
  // 4-TIER SPECTACLE TRIGGER
  // ==============================
  function spawnLightningBolt(x1, y1, x2, y2, color, width = 3, life = 0.28) {
    const pts = [{ x: x1, y: y1 }];
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 26,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 20
      });
    }
    pts.push({ x: x2, y: y2 });
    lightnings.push({ pts, color, width, life, maxLife: life });
  }

  function spawnHelperChampion(action, isSultan) {
    const side = action.side;
    const sameSide = helpers.filter((h) => h.side === side);
    if (sameSide.length >= 2) {
      const idx = helpers.findIndex((h) => h.side === side);
      if (idx >= 0) helpers.splice(idx, 1);
    }
    if (action.user?.avatarUrl) getAvatarImage(action.user.avatarUrl);
    helpers.push({
      side,
      nickname: action.user?.nickname || 'Sultan',
      initials: getInitials(action.user?.nickname || action.user?.uniqueId),
      avatarUrl: action.user?.avatarUrl || '',
      bgColor: hashColor(action.user?.uniqueId || action.user?.nickname || 's'),
      teamColor: action.teamColor,
      isSultan,
      dropProgress: 0,
      life: isSultan ? 6.5 : 4.5,
      maxLife: isSultan ? 6.5 : 4.5,
      slotOffset: sameSide.length === 0 ? 0.16 : 0.31
    });
  }

  function spawnTierEffects(action) {
    const now = performance.now();
    const allySide = action.side;
    const enemySide = allySide === 'left' ? 'right' : 'left';
    const ally = teamFx[allySide];
    const enemy = teamFx[enemySide];
    const knotX = getKnotX(displayPos);
    const ropeY = canvasH * 0.58;
    const isLeft = allySide === 'left';
    const enemyAnchorX = isLeft
      ? Math.min(canvasW - 42, knotX + canvasW * 0.28)
      : Math.max(42, knotX - canvasW * 0.28);
    const allyAnchorX = isLeft
      ? Math.max(42, knotX - canvasW * 0.28)
      : Math.min(canvasW - 42, knotX + canvasW * 0.28);

    // TIER 1: Small Gift / Chat / Like -> Cheerful hop + snappy speech bubble + dust kick
    if (action.tier === 'small') {
      ally.cheerUntil = Math.max(ally.cheerUntil, now + 900);
      ally.jumpTime = Math.max(ally.jumpTime, 0.26);
      if (!ally.bubble || now > ally.bubble.until - 300) {
        ally.bubble = { text: pickLine(LINES.t1Cheer), until: now + 1150, style: 'normal' };
      }
      for (let i = 0; i < 4; i++) {
        dustPuffs.push({
          x: allyAnchorX + (Math.random() - 0.5) * 30,
          y: ropeY + 24,
          vx: (isLeft ? 1 : -1) * (20 + Math.random() * 35),
          vy: -12 - Math.random() * 18,
          r: 4 + Math.random() * 4,
          life: 0.45,
          maxLife: 0.45
        });
      }
      return;
    }

    // TIER 2: Medium Gift (Finger Heart / GG / Follow) -> Power Surge Aura + Shockwave + Rope Lightning + Enemy Flinch
    if (action.tier === 'medium') {
      ally.auraLevel = Math.max(ally.auraLevel, 1);
      ally.auraUntil = Math.max(ally.auraUntil, now + 2600);
      ally.jumpTime = 0.35;
      ally.bubble = { text: pickLine(LINES.t2Surge), until: now + 1700, style: 'hype' };

      enemy.flinchUntil = Math.max(enemy.flinchUntil, now + 1200);
      enemy.bubble = { text: pickLine(LINES.t2Enemy), until: now + 1200, style: 'panic' };

      shockwaves.push({ x: knotX, y: ropeY, r: 10, maxR: canvasW * 0.26, color: action.teamColor, lw: 4, life: 0.42, maxLife: 0.42 });
      spawnLightningBolt(allyAnchorX, ropeY, knotX, ropeY, action.teamColor, 3, 0.3);
      return;
    }

    // TIER 3: Big Gift (Donat / Topi) -> SUPER MODE + Giant Gift Projectile Slam + Enemy Stun + Viewer Rope Helper!
    if (action.tier === 'big') {
      ally.auraLevel = Math.max(ally.auraLevel, 2);
      ally.auraUntil = Math.max(ally.auraUntil, now + 4500);
      ally.jumpTime = 0.42;
      ally.bubble = { text: pickLine(LINES.t3Super), until: now + 2400, style: 'hype' };

      hitFlash = 0.48;
      hitFlashColor = '#FFFFFF';
      speedLinesUntil = Math.max(speedLinesUntil, now + 1400);
      speedLinesColor = action.teamColor;

      // Sky lightning strike onto the knot
      spawnLightningBolt(knotX + (Math.random() - 0.5) * 40, 0, knotX, ropeY, '#F5B700', 4.5, 0.36);
      spawnLightningBolt(allyAnchorX, 0, allyAnchorX, ropeY, action.teamColor, 3.2, 0.32);

      // Giant Gift Projectile arcing to slam the enemy team!
      projectiles.push({
        t: 0,
        sx: allyAnchorX,
        sy: ropeY - 12,
        tx: enemyAnchorX,
        ty: ropeY - 4,
        side: allySide,
        enemySide,
        icon: action.icon || 'gift',
        color: action.teamColor,
        rot: 0
      });

      // Spawn Viewer Avatar Mini-Champion onto the rope!
      spawnHelperChampion(action, false);
      return;
    }

    // TIER 4: MEGA SULTAN GIFT (Singa / Galaxy) -> FULL CINEMATIC ULTIMATE TAKEOVER!!
    lastMegaAt = now;
    ally.auraLevel = 3;
    ally.auraUntil = now + 6200;
    ally.jumpTime = 0.55;
    ally.bubble = { text: pickLine(LINES.t4Sultan), until: now + 3800, style: 'sultan' };

    // Launch enemies flipping into the air & stun them!
    enemy.launchTime = enemy.launchDur;
    enemy.stunUntil = now + 4200;
    enemy.bubble = { text: pickLine(LINES.t4Enemy), until: now + 3200, style: 'panic' };

    hitFlash = 0.85;
    hitFlashColor = '#FEF08A';
    cinematicUntil = now + 4200;
    speedLinesUntil = now + 4200;
    speedLinesColor = '#F5B700';

    // Triple expanding shockwaves
    shockwaves.push({ x: knotX, y: ropeY, r: 14, maxR: canvasW * 0.56, color: '#F5B700', lw: 6, life: 0.65, maxLife: 0.65 });
    shockwaves.push({ x: enemyAnchorX, y: ropeY, r: 10, maxR: canvasW * 0.38, color: action.teamColor, lw: 5, life: 0.55, maxLife: 0.55 });

    // Lightning barrage
    for (let k = 0; k < 4; k++) {
      const tx = canvasW * (0.18 + k * 0.21);
      spawnLightningBolt(tx + (Math.random() - 0.5) * 35, 0, tx, ropeY + 12, k % 2 ? '#F5B700' : action.teamColor, 4.5, 0.45);
    }

    // GIANT BOSS SUMMON (Roaring Lion Spirit OR Cosmic Galaxy Laser!)
    const summonType = action.icon === 'galaxy' || (allySide === 'right' && action.icon !== 'lion') ? 'galaxy' : 'lion';
    summons.push({
      type: summonType,
      side: allySide,
      color: action.teamColor,
      nickname: action.user?.nickname || 'SULTAN',
      life: 4.4,
      maxLife: 4.4
    });

    // Blazing Meteor / Starfall Shower
    for (let i = 0; i < 16; i++) {
      meteors.push({
        x: isLeft ? -20 - Math.random() * 140 : canvasW + 20 + Math.random() * 140,
        y: -15 - Math.random() * canvasH * 0.7,
        vx: (isLeft ? 1 : -1) * (240 + Math.random() * 190),
        vy: 140 + Math.random() * 130,
        len: 28 + Math.random() * 26,
        color: i % 2 === 0 ? '#F5B700' : action.teamColor,
        life: 1.8 + Math.random() * 1.4
      });
    }

    // Sultan Gold Coin Rain!
    for (let i = 0; i < 28; i++) {
      goldCoins.push({
        x: Math.random() * canvasW,
        y: -12 - Math.random() * canvasH * 0.9,
        vx: (Math.random() - 0.5) * 45,
        vy: 75 + Math.random() * 95,
        spin: Math.random() * Math.PI * 2,
        vSpin: 7 + Math.random() * 7,
        r: 5.5 + Math.random() * 3,
        life: 3.4 + Math.random() * 1.4
      });
    }

    // Spawn Crowned SULTAN Champion Helper wearing viewer's avatar!
    spawnHelperChampion(action, true);
  }

  function handleAction(action) {
    const plate = action.side === 'left' ? el.leftPlate : el.rightPlate;
    plate.classList.remove('hit');
    void plate.offsetWidth;
    plate.classList.add('hit');
    setTimeout(() => plate.classList.remove('hit'), 180);

    if (action.type === 'gift') {
      flashGiftRow(action.side, action.icon);
    }

    el.tickerContent.innerHTML = `
      <div class="ticker-left">
        <span class="ticker-team-dot" style="background:${action.teamColor}"></span>
        <span class="ticker-user">${escapeHtml(action.user.nickname)}</span>
        <span class="ticker-label">${escapeHtml(action.label)}</span>
      </div>
      <span class="ticker-power">+${formatNumber(action.power)}</span>
    `;

    window.GameSFX.playPull(action.tier, action.combo, action.side);
    ropeVibration = Math.min(22, ropeVibration + (action.tier === 'mega' ? 18 : action.tier === 'big' ? 12 : action.tier === 'medium' ? 7 : 4));

    if (action.tier === 'mega') {
      screenShake = 20;
      showMegaBanner(action);
    } else if (action.tier === 'big') {
      screenShake = 11;
      showMegaBanner(action);
    } else if (action.tier === 'medium') {
      screenShake = Math.max(screenShake, 4.5);
    }

    spawnTierEffects(action);
    spawnAvatarOrb(action);
  }

  function showVictory(payload) {
    winnerSide = payload.winner;
    const renderVictoryNow = () => {
      el.victoryRound.textContent = String(payload.roundNumber);
      el.victoryEmoji.textContent = payload.teamEmoji || '🏆';
      el.victoryTeamName.textContent = `${payload.teamName} MENANG!`;
      el.victoryCard.style.borderColor = payload.teamColor || '#F5B700';

      const reasonMap = {
        knockout: 'TARIKAN KNOCKOUT SEMPURNA!',
        timeout: 'UNGGUL SAAT WAKTU HABIS!',
        sudden_death: 'PEMENANG SUDDEN DEATH!'
      };
      el.victoryReason.textContent = reasonMap[payload.reason] || 'KEMENANGAN MUTLAK!';

      if (payload.mvp) {
        el.victoryMvpBox.hidden = false;
        el.victoryMvpAvatar.innerHTML = renderAvatarHtml(payload.mvp);
        el.victoryMvpAvatar.style.background = hashColor(payload.mvp.uniqueId);
        el.victoryMvpName.textContent = payload.mvp.nickname;
        el.victoryMvpPower.textContent = `+${formatNumber(payload.mvp.totalPower)} PWR (${formatNumber(payload.mvp.totalCoins)} koin)`;
      } else {
        el.victoryMvpBox.hidden = true;
      }

      el.victoryModal.hidden = false;
      window.GameSFX.playVictory();
      spawnVictoryConfetti(payload.teamColor);
    };

    // If a Sultan Mega Gift just triggered, let viewers enjoy 1.3s of the cinematic takeover first!
    clearTimeout(victoryDelayTimer);
    const msSinceMega = performance.now() - lastMegaAt;
    if (msSinceMega < 1300) {
      victoryDelayTimer = setTimeout(renderVictoryNow, 1300 - msSinceMega);
    } else {
      renderVictoryNow();
    }
  }

  // ==============================
  // 60FPS CANVAS ARENA RENDERER
  // ==============================
  const ctx = el.canvas.getContext('2d');
  let canvasW = 600;
  let canvasH = 300;

  function resizeCanvas() {
    const rect = el.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = Math.max(200, Math.round(rect.width));
    canvasH = Math.max(120, Math.round(rect.height));
    el.canvas.width = Math.round(canvasW * dpr);
    el.canvas.height = Math.round(canvasH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  new ResizeObserver(resizeCanvas).observe(el.canvas);
  resizeCanvas();

  function getKnotX(pos) {
    const pad = canvasW * 0.12;
    const usable = canvasW - pad * 2;
    return canvasW * 0.5 + (pos / 100) * (usable * 0.5);
  }

  function spawnAvatarOrb(action) {
    const isLeft = action.side === 'left';
    const startX = isLeft ? canvasW * 0.08 : canvasW * 0.92;
    const startY = canvasH * (0.24 + Math.random() * 0.42);
    const radius =
      action.tier === 'mega' ? 24 : action.tier === 'big' ? 19 : action.tier === 'medium' ? 15 : 12;

    if (action.user?.avatarUrl) getAvatarImage(action.user.avatarUrl);

    avatarOrbs.push({
      x: startX,
      y: startY,
      startX,
      startY,
      progress: 0,
      speed: action.tier === 'mega' ? 1.85 : 2.6,
      radius,
      side: action.side,
      color: action.teamColor,
      bgColor: hashColor(action.user?.uniqueId || action.user?.nickname || 'p'),
      initials: getInitials(action.user?.nickname || action.user?.uniqueId),
      avatarUrl: action.user?.avatarUrl || '',
      power: action.power,
      nickname: action.user?.nickname || 'Penonton',
      tier: action.tier
    });

    if (avatarOrbs.length > 26) avatarOrbs.shift();
  }

  function spawnImpactBurst(x, y, color, tier) {
    const count = tier === 'mega' ? 34 : tier === 'big' ? 20 : tier === 'medium' ? 12 : 7;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (tier === 'mega' ? 195 : tier === 'big' ? 140 : 105) * (0.35 + Math.random() * 0.85);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        size: (tier === 'mega' ? 5.8 : 3.8) * (0.6 + Math.random() * 0.7),
        color: i % 3 === 0 ? '#F5B700' : i % 3 === 1 ? '#FFFFFF' : color,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85
      });
    }
  }

  function spawnVictoryConfetti(teamColor) {
    confetti.length = 0;
    const colors = [teamColor || '#F5B700', '#F5B700', '#FFFFFF', '#38BDF8', '#FB7185'];
    for (let i = 0; i < 65; i++) {
      confetti.push({
        x: Math.random() * canvasW,
        y: -10 - Math.random() * canvasH * 0.5,
        vx: (Math.random() - 0.5) * 95,
        vy: 75 + Math.random() * 125,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        w: 6 + Math.random() * 5,
        h: 3 + Math.random() * 3,
        color: colors[i % colors.length],
        life: 3.5 + Math.random() * 2
      });
    }
  }

  // Draw Tier 4 Giant Summon (Roaring Golden Lion OR Cosmic Galaxy Laser)
  function drawSummons(now, ropeY) {
    for (let i = summons.length - 1; i >= 0; i--) {
      const s = summons[i];
      const progress = 1 - s.life / s.maxLife;
      const alpha = progress < 0.12 ? progress / 0.12 : s.life < 0.6 ? s.life / 0.6 : 1;
      const isLeft = s.side === 'left';
      const cx = isLeft ? canvasW * 0.22 : canvasW * 0.78;
      const cy = canvasH * 0.45;
      const baseR = Math.min(canvasW * 0.22, canvasH * 0.38);

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha * 0.92);

      if (s.type === 'lion') {
        // Pulsing Golden Roar Shock Rings
        const roarPulse = (now * 0.004) % 1;
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 3;
        ctx.globalAlpha = (1 - roarPulse) * alpha * 0.7;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * (0.8 + roarPulse * 1.15), 0, Math.PI * 2);
        ctx.stroke();

        // Blazing Golden Lion Mane Rays
        ctx.globalAlpha = alpha * 0.9;
        ctx.save();
        ctx.translate(cx, cy);
        const spikes = 14;
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        for (let k = 0; k < spikes * 2; k++) {
          const ang = (k * Math.PI) / spikes + Math.sin(now * 0.005) * 0.08;
          const rad = k % 2 === 0 ? baseR * 1.15 : baseR * 0.78;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        // Lion Face
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 0.72, 0, Math.PI * 2);
        ctx.fill();

        // Golden Crown
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-baseR * 0.38, -baseR * 0.62);
        ctx.lineTo(-baseR * 0.22, -baseR * 0.96);
        ctx.lineTo(0, -baseR * 0.72);
        ctx.lineTo(baseR * 0.22, -baseR * 0.96);
        ctx.lineTo(baseR * 0.38, -baseR * 0.62);
        ctx.closePath();
        ctx.fill();

        // Glowing Fierce Eyes
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-baseR * 0.34, -baseR * 0.16);
        ctx.lineTo(-baseR * 0.08, -baseR * 0.05);
        ctx.lineTo(-baseR * 0.28, baseR * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(baseR * 0.34, -baseR * 0.16);
        ctx.lineTo(baseR * 0.08, -baseR * 0.05);
        ctx.lineTo(baseR * 0.28, baseR * 0.02);
        ctx.closePath();
        ctx.fill();

        // Roaring Mouth
        ctx.fillStyle = '#7C2D12';
        ctx.beginPath();
        ctx.ellipse(0, baseR * 0.28, baseR * 0.26, baseR * (0.18 + 0.05 * Math.sin(now * 0.025)), 0, 0, Math.PI * 2);
        ctx.fill();
        // Fangs
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(-baseR * 0.16, baseR * 0.15);
        ctx.lineTo(-baseR * 0.1, baseR * 0.28);
        ctx.lineTo(-baseR * 0.05, baseR * 0.15);
        ctx.moveTo(baseR * 0.16, baseR * 0.15);
        ctx.lineTo(baseR * 0.1, baseR * 0.28);
        ctx.lineTo(baseR * 0.05, baseR * 0.15);
        ctx.fill();
        ctx.restore();
      } else {
        // COSMIC GALAXY VORTEX + ORBITAL LASER BEAM!
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(now * 0.0025);
        for (let ring = 0; ring < 3; ring++) {
          ctx.strokeStyle = ring === 0 ? '#38BDF8' : ring === 1 ? '#FDE047' : '#FFFFFF';
          ctx.lineWidth = 3 - ring * 0.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, baseR * (1.2 - ring * 0.24), baseR * (0.45 - ring * 0.08), ring * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        }
        const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, baseR * 0.6);
        coreGrad.addColorStop(0, '#FFFFFF');
        coreGrad.addColorStop(0.4, '#38BDF8');
        coreGrad.addColorStop(1, 'rgba(29,99,237,0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Blazing Horizontal Cosmic Laser Beam sweeping toward opponent!
        const beamH = 18 + Math.sin(now * 0.04) * 5;
        const beamX = isLeft ? cx : 0;
        const beamW = isLeft ? canvasW - cx : cx;
        const beamGrad = ctx.createLinearGradient(0, ropeY - beamH, 0, ropeY + beamH);
        beamGrad.addColorStop(0, 'rgba(56,189,248,0)');
        beamGrad.addColorStop(0.35, 'rgba(56,189,248,0.65)');
        beamGrad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
        beamGrad.addColorStop(0.65, 'rgba(245,183,0,0.65)');
        beamGrad.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(beamX, ropeY - beamH, beamW, beamH * 2);
      }

      ctx.restore();
    }
  }

  // Draw Speech Bubble cleanly clamped inside canvas bounds
  function drawSpeechBubble(x, topY, text, style) {
    ctx.save();
    ctx.font = `800 ${Math.max(10, Math.round(canvasW * 0.025))}px "Barlow Condensed", sans-serif`;
    const metrics = ctx.measureText(text);
    const padX = 8;
    const bw = metrics.width + padX * 2;
    const bh = Math.max(18, Math.round(canvasW * 0.042));
    const bx = Math.max(6, Math.min(canvasW - bw - 6, x - bw / 2));
    const by = Math.max(6, topY - bh - 6);

    const bg =
      style === 'sultan' ? '#F5B700' : style === 'panic' ? '#FEF2F2' : style === 'hype' ? '#FEF9C3' : '#FFFFFF';
    const border = style === 'sultan' ? '#FFFFFF' : style === 'panic' ? '#EF4444' : '#141822';
    const fg = style === 'panic' ? '#B91C1C' : '#111827';

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 6);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    const tipX = Math.max(bx + 8, Math.min(bx + bw - 8, x));
    ctx.beginPath();
    ctx.moveTo(tipX - 4, by + bh - 1);
    ctx.lineTo(tipX + 4, by + bh - 1);
    ctx.lineTo(tipX, by + bh + 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.restore();
  }

  // Expressive Living Character Renderer!
  function drawTugger(x, y, dir, color, strain, phase, baseScale, fx, now, isLeader, customAvatar) {
    const aura = now < fx.auraUntil ? fx.auraLevel : 0;
    const stunned = now < fx.stunUntil;
    const flinch = now < fx.flinchUntil;
    const cheer = now < fx.cheerUntil;
    const launching = fx.launchTime > 0;
    const isVictory = gameStatus === 'victory' && winnerSide === (dir < 0 ? 'left' : 'right');
    const isDefeat = gameStatus === 'victory' && winnerSide && winnerSide !== (dir < 0 ? 'left' : 'right');

    // Growth boost during Super / Titan mode!
    const growth = aura === 3 ? 1.36 : aura === 2 ? 1.18 : aura === 1 ? 1.07 : 1.0;
    const scale = baseScale * growth;

    // Jump or air-launch offset
    let jumpY = 0;
    let launchRot = 0;
    if (launching) {
      const p = 1 - fx.launchTime / fx.launchDur; // 0 -> 1
      jumpY = -Math.sin(p * Math.PI) * 52 * baseScale;
      launchRot = dir * p * Math.PI * 2;
    } else if (fx.jumpTime > 0) {
      jumpY = -Math.sin(fx.jumpTime * Math.PI * 3) * 10 * baseScale;
    } else if (isVictory) {
      jumpY = -Math.abs(Math.sin(phase * 1.8)) * 14 * baseScale;
    }

    const bob = launching ? 0 : Math.sin(phase) * (1.1 + strain * 2.2) * scale;
    const lean = isVictory
      ? 0
      : isDefeat || stunned
        ? -dir * 0.28
        : flinch
          ? -dir * 0.14
          : dir * (0.24 + strain * 0.28 + aura * 0.05);

    ctx.save();
    ctx.translate(x, y + bob + jumpY);

    // 1. Ground Shadow (stays on floor even during jump/launch!)
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 26 * baseScale - jumpY, 15 * scale, 4.5 * baseScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Super-Saiyan / Surge Power Aura!
    if (aura >= 1 && !launching) {
      ctx.save();
      ctx.scale(scale, scale);
      // Energy ground ring
      ctx.strokeStyle = aura === 3 ? '#FDE047' : color;
      ctx.lineWidth = aura === 3 ? 3 : 2;
      ctx.globalAlpha = 0.65 + 0.25 * Math.sin(now * 0.02);
      ctx.beginPath();
      ctx.ellipse(0, 23, 18 + aura * 3, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Spiky Flame / Electric Aura (Tier 3 Super & Tier 4 Titan)
      if (aura >= 2) {
        const spikeColor = aura === 3 ? '#F5B700' : color;
        ctx.fillStyle = spikeColor;
        ctx.globalAlpha = 0.34 + 0.14 * Math.sin(now * 0.028);
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const ang = -Math.PI + (k / 9) * Math.PI * 2;
          const jitter = Math.sin(now * 0.03 + k * 2.1) * 5;
          const rx = Math.cos(ang) * (20 + (k % 2 ? 9 : 2) + jitter * 0.4);
          const ry = Math.sin(ang) * (28 + (k % 2 ? 12 : 3) + jitter) - 4;
          if (k === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();

        if (aura === 3) {
          // Inner white-gold core flame
          ctx.fillStyle = '#FEF08A';
          ctx.globalAlpha = 0.42;
          ctx.beginPath();
          ctx.ellipse(0, -6, 15, 25 + Math.sin(now * 0.035) * 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Apply character scale & launch tumble rotation
    ctx.scale(scale, scale);
    if (launchRot) ctx.rotate(launchRot);

    // 3. Braced Legs
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (launching) {
      ctx.moveTo(-4, 8);
      ctx.lineTo(-14, 18);
      ctx.moveTo(4, 8);
      ctx.lineTo(14, 18);
    } else {
      ctx.moveTo(dir * -4, 10);
      ctx.lineTo(dir * -12, 24);
      ctx.moveTo(dir * 3, 10);
      ctx.lineTo(dir * 10, 24);
    }
    ctx.stroke();

    // 4. Torso & Arms
    ctx.save();
    ctx.rotate(lean);
    const torsoW = aura >= 2 ? 21 : 18;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-torsoW / 2, -11, torsoW, 22, 6);
    ctx.fill();

    // Jersey stripe (Gold trim in Titan mode!)
    ctx.fillStyle = aura === 3 ? '#FDE047' : 'rgba(255,255,255,0.28)';
    ctx.fillRect(-3, -10, 6, 20);

    // 5. Head (Either Viewer Avatar Helper OR Expressive Animated Athlete Face!)
    if (customAvatar) {
      const hr = 10.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -21, hr, 0, Math.PI * 2);
      ctx.fillStyle = customAvatar.bgColor;
      ctx.fill();
      const img = getAvatarImage(customAvatar.avatarUrl);
      if (img) {
        ctx.save();
        ctx.clip();
        ctx.drawImage(img, -hr, -21 - hr, hr * 2, hr * 2);
        ctx.restore();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 8.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(customAvatar.initials, 0, -20.5);
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = customAvatar.isSultan ? '#FDE047' : '#FFFFFF';
      ctx.stroke();
      ctx.restore();

      // Crown on Sultan Helper!
      if (customAvatar.isSultan) {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(-7, -31);
        ctx.lineTo(-5, -38);
        ctx.lineTo(0, -33.5);
        ctx.lineTo(5, -38);
        ctx.lineTo(7, -31);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Athlete Head
      ctx.fillStyle = '#FDE6C4';
      ctx.beginPath();
      ctx.arc(0, -19.5, 8.2, 0, Math.PI * 2);
      ctx.fill();

      // Headband
      ctx.fillStyle = aura === 3 ? '#F5B700' : color;
      ctx.fillRect(-8.2, -24.2, 16.4, 3.6);
      // Flowing headband tails
      ctx.strokeStyle = aura === 3 ? '#F5B700' : color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(dir * 7, -22.5);
      ctx.lineTo(dir * 14, -20 + Math.sin(phase * 2) * 2.5);
      ctx.stroke();

      // Golden Crown during Tier 4 Titan Mode!
      if (aura === 3 || isVictory) {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(-6, -26.5);
        ctx.lineTo(-4.5, -33);
        ctx.lineTo(0, -29);
        ctx.lineTo(4.5, -33);
        ctx.lineTo(6, -26.5);
        ctx.closePath();
        ctx.fill();
      }

      // EXPRESSIVE FACE (Facing toward center rope: -dir)
      const faceX = -dir * 2.2;
      if (stunned || launching || isDefeat) {
        // Dizzy X X eyes
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.5;
        [-2.5, 2.5].forEach((ox) => {
          ctx.beginPath();
          ctx.moveTo(faceX + ox - 1.5, -20.2);
          ctx.lineTo(faceX + ox + 1.5, -17.6);
          ctx.moveTo(faceX + ox + 1.5, -20.2);
          ctx.lineTo(faceX + ox - 1.5, -17.6);
          ctx.stroke();
        });
        // Wavy ouch mouth
        ctx.fillStyle = '#991B1B';
        ctx.beginPath();
        ctx.arc(faceX, -14.2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (flinch || (dir < 0 && serverVel > 18) || (dir > 0 && serverVel < -18)) {
        // Panicked wide shocked O O eyes + screaming mouth + sweat drop!
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(faceX - 2.3, -19, 2.2, 0, Math.PI * 2);
        ctx.arc(faceX + 2.3, -19, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(faceX - 2.3, -19, 0.9, 0, Math.PI * 2);
        ctx.arc(faceX + 2.3, -19, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath();
        ctx.ellipse(faceX, -14.5, 2.6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Blue panic sweat drop
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(dir * 5.5, -21 + ((now * 0.01) % 4), 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (aura >= 2) {
        // SUPER / TITAN FIERCE GLOWING EYES + ROAR!
        ctx.fillStyle = aura === 3 ? '#FDE047' : '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(faceX - 4.2, -20.4);
        ctx.lineTo(faceX - 0.6, -18.8);
        ctx.lineTo(faceX - 3.6, -17.6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(faceX + 4.2, -20.4);
        ctx.lineTo(faceX + 0.6, -18.8);
        ctx.lineTo(faceX + 3.6, -17.6);
        ctx.closePath();
        ctx.fill();
        // Battle shout mouth
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath();
        ctx.roundRect(faceX - 2.8, -16, 5.6, 3.4, 1.4);
        ctx.fill();
      } else if (cheer || isVictory) {
        // Happy ^ ^ eyes + grin!
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(faceX - 2.4, -18.4, 1.8, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(faceX + 2.4, -18.4, 1.8, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(faceX, -15.6, 2.5, 0, Math.PI);
        ctx.stroke();
      } else {
        // Focused determined pulling face
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(faceX - 2.2, -18.8, 1.3, 0, Math.PI * 2);
        ctx.arc(faceX + 2.2, -18.8, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(faceX - 2.2, -14.8);
        ctx.lineTo(faceX + 2.2, -14.8);
        ctx.stroke();
      }
    }

    // 6. Arms (pumping skyward on victory, flailing on launch, gripping rope normally!)
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (isVictory) {
      ctx.moveTo(-6, -6);
      ctx.lineTo(-12, -22 + Math.sin(phase * 3) * 3);
      ctx.moveTo(6, -6);
      ctx.lineTo(12, -22 - Math.sin(phase * 3) * 3);
    } else if (launching) {
      ctx.moveTo(-6, -4);
      ctx.lineTo(-15, -14);
      ctx.moveTo(6, -4);
      ctx.lineTo(15, -14);
    } else {
      ctx.moveTo(0, -4);
      ctx.lineTo(-dir * 16, 0);
    }
    ctx.stroke();
    ctx.restore(); // end torso lean

    // 7. Orbiting Dizzy Stars above stunned/defeated head!
    if ((stunned || isDefeat) && !launching) {
      for (let s = 0; s < 3; s++) {
        const ang = now * 0.008 + (s * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 11;
        const sy = -33 + Math.sin(ang) * 3.5;
        ctx.fillStyle = '#FDE047';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', sx, sy);
      }
    }

    ctx.restore();

    // 8. Speech Bubble above lead character
    if (isLeader && fx.bubble && now < fx.bubble.until) {
      drawSpeechBubble(x, y + jumpY - 34 * scale, fx.bubble.text, fx.bubble.style);
    }
  }

  let lastFrame = performance.now();

  function renderFrame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    // Update character timers
    for (const side of ['left', 'right']) {
      const fx = teamFx[side];
      if (fx.jumpTime > 0) fx.jumpTime = Math.max(0, fx.jumpTime - dt);
      if (fx.launchTime > 0) fx.launchTime = Math.max(0, fx.launchTime - dt);
      if (now >= fx.auraUntil) fx.auraLevel = 0;
    }

    displayPos += (serverPos - displayPos) * Math.min(1, dt * 14);
    screenShake = Math.max(0, screenShake - dt * 36);
    ropeVibration = Math.max(0, ropeVibration - dt * 28);
    hitFlash = Math.max(0, hitFlash - dt * 3.6);

    ctx.save();
    if (screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * screenShake;
      const sy = (Math.random() - 0.5) * screenShake * 0.65;
      ctx.translate(sx, sy);
    }

    ctx.clearRect(-24, -24, canvasW + 48, canvasH + 48);

    const tuggerScale = Math.max(0.62, Math.min(1.55, canvasH / 150));
    const ropeY = canvasH * 0.58;
    const pad = canvasW * 0.12;
    const knotX = getKnotX(displayPos);

    // 1. Arena Floor Split Territories
    const leftGrad = ctx.createLinearGradient(0, 0, canvasW * 0.5, 0);
    leftGrad.addColorStop(0, `${leftColor}44`);
    leftGrad.addColorStop(1, `${leftColor}0A`);
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, canvasW * 0.5, canvasH);

    const rightGrad = ctx.createLinearGradient(canvasW * 0.5, 0, canvasW, 0);
    rightGrad.addColorStop(0, `${rightColor}0A`);
    rightGrad.addColorStop(1, `${rightColor}44`);
    ctx.fillStyle = rightGrad;
    ctx.fillRect(canvasW * 0.5, 0, canvasW * 0.5, canvasH);

    // Tier 4 Cinematic Darkening Spotlight
    if (now < cinematicUntil) {
      const darkAlpha = Math.min(0.45, ((cinematicUntil - now) / 1000) * 0.35);
      ctx.fillStyle = `rgba(6, 8, 14, ${darkAlpha})`;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    // Floor horizon stage deck
    const deckY = ropeY + 27 * tuggerScale;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, deckY, canvasW, Math.max(0, canvasH - deckY));

    // Danger zone pulse
    if (Math.abs(displayPos) >= 72) {
      const dangerAlpha = 0.13 + 0.1 * Math.sin(now * 0.015);
      ctx.fillStyle = displayPos < 0 ? leftColor : rightColor;
      ctx.globalAlpha = dangerAlpha;
      if (displayPos < 0) ctx.fillRect(0, 0, pad * 1.45, canvasH);
      else ctx.fillRect(canvasW - pad * 1.45, 0, pad * 1.45, canvasH);
      ctx.globalAlpha = 1;
    }

    // Anime Kinetic Speed Lines (Tier 3 & Tier 4!)
    if (now < speedLinesUntil) {
      ctx.save();
      ctx.strokeStyle = speedLinesColor;
      ctx.globalAlpha = 0.26;
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + Math.sin(now * 0.01 + i) * 0.04;
        const r1 = Math.max(canvasW, canvasH) * 0.34;
        const r2 = Math.max(canvasW, canvasH) * 0.72;
        ctx.beginPath();
        ctx.moveTo(canvasW * 0.5 + Math.cos(ang) * r1, canvasH * 0.5 + Math.sin(ang) * r1);
        ctx.lineTo(canvasW * 0.5 + Math.cos(ang) * r2, canvasH * 0.5 + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Tier 4 Giant Boss Summons (behind rope & characters!)
    for (let i = summons.length - 1; i >= 0; i--) {
      summons[i].life -= dt;
      if (summons[i].life <= 0) summons.splice(i, 1);
    }
    if (summons.length > 0) drawSummons(now, ropeY);

    // 3. Meteors / Shooting Stars
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.life -= dt;
      if (m.life <= 0) {
        meteors.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const mag = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / mag) * m.len;
      const ty = m.y - (m.vy / mag) * m.len;
      ctx.save();
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Finish Lines & Center Marker
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = leftColor;
    ctx.beginPath();
    ctx.moveTo(pad, 12);
    ctx.lineTo(pad, canvasH - 20);
    ctx.stroke();

    ctx.strokeStyle = rightColor;
    ctx.beginPath();
    ctx.moveTo(canvasW - pad, 12);
    ctx.lineTo(canvasW - pad, canvasH - 20);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(canvasW * 0.5, 16);
    ctx.lineTo(canvasW * 0.5, canvasH - 20);
    ctx.stroke();
    ctx.restore();

    ctx.font = `800 ${Math.max(10, Math.round(canvasW * 0.025))}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.74)';
    ctx.fillText('GARIS MENANG', pad, canvasH - 7);
    ctx.fillText('GARIS MENANG', canvasW - pad, canvasH - 7);

    // 5. Dust Puffs
    for (let i = dustPuffs.length - 1; i >= 0; i--) {
      const d = dustPuffs[i];
      d.life -= dt;
      if (d.life <= 0) {
        dustPuffs.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r += 10 * dt;
      ctx.save();
      ctx.globalAlpha = (d.life / d.maxLife) * 0.42;
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Living Tugger Squads + Viewer Avatar Rope Champions!
    const leftStrain = Math.min(1, Math.max(0, -serverVel / 45));
    const rightStrain = Math.min(1, Math.max(0, serverVel / 45));
    const phase = now * 0.0085;

    const leftAnchor1 = Math.max(28 * tuggerScale, knotX - canvasW * 0.23);
    const leftAnchor2 = Math.max(16 * tuggerScale, knotX - canvasW * 0.37);
    const rightAnchor1 = Math.min(canvasW - 28 * tuggerScale, knotX + canvasW * 0.23);
    const rightAnchor2 = Math.min(canvasW - 16 * tuggerScale, knotX + canvasW * 0.37);

    drawTugger(leftAnchor2, ropeY + 4 * tuggerScale, -1, leftColor, leftStrain, phase, tuggerScale, teamFx.left, now, false, null);
    drawTugger(leftAnchor1, ropeY + 4 * tuggerScale, -1, leftColor, leftStrain + 0.15, phase + 1.1, tuggerScale, teamFx.left, now, true, null);
    drawTugger(rightAnchor1, ropeY + 4 * tuggerScale, 1, rightColor, rightStrain + 0.15, phase + 0.6, tuggerScale, teamFx.right, now, true, null);
    drawTugger(rightAnchor2, ropeY + 4 * tuggerScale, 1, rightColor, rightStrain, phase + 1.7, tuggerScale, teamFx.right, now, false, null);

    // Draw Viewer Avatar Champions pulling on the rope!
    for (let i = helpers.length - 1; i >= 0; i--) {
      const h = helpers[i];
      h.life -= dt;
      if (h.life <= 0) {
        helpers.splice(i, 1);
        continue;
      }
      h.dropProgress = Math.min(1, h.dropProgress + dt * 3.8);
      const isLeft = h.side === 'left';
      const hx = isLeft
        ? Math.max(22, knotX - canvasW * h.slotOffset)
        : Math.min(canvasW - 22, knotX + canvasW * h.slotOffset);
      const dropEase = 1 - Math.pow(1 - h.dropProgress, 3);
      const hy = -25 + (ropeY + 5 * tuggerScale + 25) * dropEase;

      // Light pillar while dropping in
      if (h.dropProgress < 0.95) {
        ctx.save();
        ctx.globalAlpha = (1 - h.dropProgress) * 0.5;
        ctx.fillStyle = h.isSultan ? '#FDE047' : h.teamColor;
        ctx.fillRect(hx - 12, 0, 24, ropeY + 28);
        ctx.restore();
      }

      const helperFx = {
        auraLevel: h.isSultan ? 3 : 2,
        auraUntil: now + 500,
        stunUntil: 0,
        flinchUntil: 0,
        cheerUntil: now + 500,
        jumpTime: 0,
        launchTime: 0,
        launchDur: 1,
        bubble: null
      };
      drawTugger(hx, hy, isLeft ? -1 : 1, h.teamColor, 0.7, phase + 2.2 + i, tuggerScale * (h.isSultan ? 0.98 : 0.85), helperFx, now, false, h);

      // Viewer Name Tag under Helper (clamped inside canvas bounds & above GARIS MENANG)
      ctx.save();
      ctx.font = '800 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = h.isSultan ? '#FDE047' : '#FFFFFF';
      ctx.strokeStyle = 'rgba(10,12,18,0.92)';
      ctx.lineWidth = 3;
      const tag = (h.isSultan ? '👑 ' : '') + h.nickname.slice(0, 10);
      const tagX = Math.max(34, Math.min(canvasW - 34, hx));
      const tagY = Math.min(canvasH - 18, hy + 25 * tuggerScale);
      ctx.strokeText(tag, tagX, tagY);
      ctx.fillText(tag, tagX, tagY);
      ctx.restore();
    }

    // 7. Braided Rope with Tension Vibration & Energy Glow
    const ropeLeftX = -10;
    const ropeRightX = canvasW + 10;
    const vibOffset = Math.sin(now * 0.08) * ropeVibration * 0.38;

    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY + 6);
    ctx.quadraticCurveTo(knotX, ropeY + 6 + vibOffset, ropeRightX, ropeY + 6);
    ctx.stroke();

    ctx.strokeStyle = '#C89B54';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY);
    ctx.quadraticCurveTo(knotX, ropeY + vibOffset, ropeRightX, ropeY);
    ctx.stroke();

    ctx.strokeStyle = '#F3D08E';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -displayPos * 2.1;
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY - 1.5);
    ctx.quadraticCurveTo(knotX, ropeY - 1.5 + vibOffset, ropeRightX, ropeY - 1.5);
    ctx.stroke();

    ctx.strokeStyle = '#7E5A24';
    ctx.lineDashOffset = -displayPos * 2.1 + 7;
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY + 2);
    ctx.quadraticCurveTo(knotX, ropeY + 2 + vibOffset, ropeRightX, ropeY + 2);
    ctx.stroke();
    ctx.restore();

    // 8. Center Championship Knot Marker
    const knotY = ropeY + vibOffset * 0.5;
    ctx.save();
    ctx.translate(knotX, knotY);
    ctx.fillStyle = '#F5B700';
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(10, 4);
    ctx.lineTo(7, 32);
    ctx.lineTo(0, 25);
    ctx.lineTo(-7, 32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#141822';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#F5B700';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayPos < -3 ? '◀' : displayPos > 3 ? '▶' : '★', 0, 1);
    ctx.restore();

    // 9. Tier 3 Giant Gift Projectiles Slamming Enemies!
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.t += dt * 2.1;
      pr.rot += dt * 11;
      const t = Math.min(1, pr.t);
      const px = pr.sx + (pr.tx - pr.sx) * t;
      const py = pr.sy + (pr.ty - pr.sy) * t - Math.sin(t * Math.PI) * 58;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(pr.rot);
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const iconChar = pr.icon === 'donut' ? '🍩' : pr.icon === 'cap' ? '🧢' : pr.icon === 'heart' ? '💖' : '🎁';
      ctx.fillText(iconChar, 0, 1);
      ctx.restore();

      if (t >= 1) {
        // SLAM IMPACT -> STUN ENEMY TEAM!
        const enemy = teamFx[pr.enemySide];
        enemy.stunUntil = Math.max(enemy.stunUntil, now + 2600);
        enemy.bubble = { text: pickLine(LINES.t3Enemy), until: now + 2200, style: 'panic' };
        shockwaves.push({ x: pr.tx, y: pr.ty, r: 8, maxR: canvasW * 0.28, color: '#FDE047', lw: 5, life: 0.45, maxLife: 0.45 });
        spawnImpactBurst(pr.tx, pr.ty, pr.color, 'big');
        floatTexts.push({
          x: pr.tx,
          y: pr.ty - 24,
          vy: -42,
          text: 'BONK!! STUN!',
          sub: '',
          color: '#FDE047',
          size: 20,
          life: 0.9,
          maxLife: 0.9
        });
        projectiles.splice(i, 1);
      }
    }

    // 10. Shockwave Rings
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      const rad = sw.r + (sw.maxR - sw.r) * (1 - Math.pow(1 - p, 2));
      ctx.save();
      ctx.globalAlpha = (sw.life / sw.maxLife) * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lw * (1 - p * 0.6);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 11. Lightning Bolts
    for (let i = lightnings.length - 1; i >= 0; i--) {
      const bolt = lightnings[i];
      bolt.life -= dt;
      if (bolt.life <= 0) {
        lightnings.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = bolt.life / bolt.maxLife;
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = bolt.width;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      bolt.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.2, bolt.width * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    // 12. Flying Viewer Avatar Orbs
    for (let i = avatarOrbs.length - 1; i >= 0; i--) {
      const orb = avatarOrbs[i];
      orb.progress += dt * orb.speed;
      const t = Math.min(1, orb.progress);
      const ease = 1 - Math.pow(1 - t, 3);
      orb.x = orb.startX + (knotX - orb.startX) * ease;
      orb.y = orb.startY + (knotY - orb.startY) * ease - Math.sin(t * Math.PI) * 34;

      ctx.save();
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
      ctx.fillStyle = orb.bgColor;
      ctx.fill();

      const img = getAvatarImage(orb.avatarUrl);
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.radius - 1.5, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, orb.x - orb.radius, orb.y - orb.radius, orb.radius * 2, orb.radius * 2);
        ctx.restore();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 ${Math.round(orb.radius * 0.85)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(orb.initials, orb.x, orb.y + 1);
      }

      ctx.lineWidth = 2.6;
      ctx.strokeStyle = orb.tier === 'mega' ? '#FDE047' : orb.color;
      ctx.stroke();
      ctx.restore();

      if (t >= 1) {
        spawnImpactBurst(knotX, knotY, orb.color, orb.tier);
        floatTexts.push({
          x: knotX + (Math.random() - 0.5) * 38,
          y: knotY - 18,
          vy: -48 - (orb.tier === 'mega' ? 22 : 0),
          text: `+${formatNumber(orb.power)}`,
          sub: orb.nickname,
          color: orb.tier === 'mega' || orb.tier === 'big' ? '#FDE047' : '#FFFFFF',
          size: orb.tier === 'mega' ? 28 : orb.tier === 'big' ? 22 : 16,
          life: 1.1,
          maxLife: 1.1
        });
        avatarOrbs.splice(i, 1);
      }
    }

    // 13. Sultan Gold Coins Rain
    for (let i = goldCoins.length - 1; i >= 0; i--) {
      const c = goldCoins[i];
      c.life -= dt;
      if (c.life <= 0 || c.y > canvasH + 15) {
        goldCoins.splice(i, 1);
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.spin += c.vSpin * dt;
      const sx = Math.max(0.2, Math.abs(Math.cos(c.spin)));
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(sx, 1);
      ctx.fillStyle = '#F5B700';
      ctx.beginPath();
      ctx.arc(0, 0, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 14. Impact Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 15. Floating Power Popups
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        floatTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
      const alpha = Math.min(1, ft.life * 2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = `800 ${ft.size}px "Barlow Condensed", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10,12,18,0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);

      if (ft.sub) {
        ctx.font = `700 11px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeText(ft.sub.slice(0, 14), ft.x, ft.y + 13);
        ctx.fillText(ft.sub.slice(0, 14), ft.x, ft.y + 13);
      }
      ctx.restore();
    }

    // 16. Victory Confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.life -= dt;
      if (c.life <= 0) {
        confetti.splice(i, 1);
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vRot * dt;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }

    // 17. Brief Impact Hit-Flash
    if (hitFlash > 0.01) {
      ctx.fillStyle = hitFlashColor;
      ctx.globalAlpha = hitFlash * 0.42;
      ctx.fillRect(-24, -24, canvasW + 48, canvasH + 48);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
    requestAnimationFrame(renderFrame);
  }

  requestAnimationFrame(renderFrame);

  // ==============================
  // SOCKET.IO LIVE CONNECTION
  // ==============================
  const socket = io();
  socket.on('game:state', applyFullState);
  socket.on('game:config', applyConfig);
  socket.on('game:tick', applyTick);
  socket.on('game:action', handleAction);
  socket.on('game:leaderboards', (lbs) => renderLeaderboard(lbs.roundLeaderboard));
  socket.on('game:victory', showVictory);
  socket.on('game:suddenDeath', () => window.GameSFX.playSuddenDeath());
  socket.on('game:roundReset', () => {
    clearTimeout(victoryDelayTimer);
    winnerSide = null;
    el.victoryModal.hidden = true;
    confetti.length = 0;
    helpers.length = 0;
    summons.length = 0;
    projectiles.length = 0;
    teamFx.left = createTeamFx();
    teamFx.right = createTeamFx();
  });
})();
