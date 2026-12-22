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
  let leftColor = '#E63946';
  let rightColor = '#1D63ED';

  // Visual juice state
  let screenShake = 0;
  let ropeVibration = 0;
  let megaBannerTimeout = null;
  const avatarCache = new Map();
  const avatarOrbs = [];
  const particles = [];
  const floatTexts = [];
  const confetti = [];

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
        volume: typeof cfg.rules.sfxVolume === 'number' ? cfg.rules.sfxVolume : 0.7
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
      setTimeout(() => target.classList.remove('flash'), 380);
    }
  }

  function updateBalanceUI(pos) {
    // pos in [-100, +100]. Left winning = pos < 0 => leftPct > 50%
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
    el.megaAvatar.innerHTML = renderAvatarHtml(action.user);
    el.megaAvatar.style.background = action.teamColor;
    el.megaUser.textContent = `${action.user.nickname} • ${action.teamName}`;
    el.megaCallout.textContent = `${action.label.toUpperCase()} (+${formatNumber(action.power)})`;
    el.megaIcon.innerHTML = window.GameIcons.getGiftIconSvg(action.icon);
    el.megaBanner.hidden = false;
    clearTimeout(megaBannerTimeout);
    megaBannerTimeout = setTimeout(() => {
      el.megaBanner.hidden = true;
    }, action.tier === 'mega' ? 3200 : 2100);
  }

  function handleAction(action) {
    // Pulse team plate
    const plate = action.side === 'left' ? el.leftPlate : el.rightPlate;
    plate.classList.remove('hit');
    void plate.offsetWidth;
    plate.classList.add('hit');
    setTimeout(() => plate.classList.remove('hit'), 160);

    if (action.type === 'gift') {
      flashGiftRow(action.side, action.icon);
    }

    // Update compact ticker
    el.tickerContent.innerHTML = `
      <div class="ticker-left">
        <span class="ticker-team-dot" style="background:${action.teamColor}"></span>
        <span class="ticker-user">${escapeHtml(action.user.nickname)}</span>
        <span class="ticker-label">${escapeHtml(action.label)}</span>
      </div>
      <span class="ticker-power">+${formatNumber(action.power)}</span>
    `;

    // SFX & visual trauma
    window.GameSFX.playPull(action.tier, action.combo, action.side);
    ropeVibration = Math.min(18, ropeVibration + (action.tier === 'mega' ? 14 : action.tier === 'big' ? 9 : 4.5));
    if (action.tier === 'mega') {
      screenShake = 14;
      showMegaBanner(action);
    } else if (action.tier === 'big') {
      screenShake = 7;
      showMegaBanner(action);
    } else if (action.tier === 'medium') {
      screenShake = Math.max(screenShake, 3);
    }

    // Spawn flying avatar orb in canvas
    spawnAvatarOrb(action);
  }

  function showVictory(payload) {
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
    const startY = canvasH * (0.28 + Math.random() * 0.44);
    const radius =
      action.tier === 'mega' ? 24 : action.tier === 'big' ? 19 : action.tier === 'medium' ? 15 : 12;

    if (action.user?.avatarUrl) {
      getAvatarImage(action.user.avatarUrl);
    }

    avatarOrbs.push({
      x: startX,
      y: startY,
      startX,
      startY,
      progress: 0,
      speed: action.tier === 'mega' ? 1.8 : 2.6,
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
    const count = tier === 'mega' ? 28 : tier === 'big' ? 16 : tier === 'medium' ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (tier === 'mega' ? 170 : 105) * (0.35 + Math.random() * 0.85);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 35,
        size: (tier === 'mega' ? 5.5 : 3.6) * (0.6 + Math.random() * 0.7),
        color: i % 3 === 0 ? '#F5B700' : i % 3 === 1 ? '#FFFFFF' : color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function spawnVictoryConfetti(teamColor) {
    confetti.length = 0;
    const colors = [teamColor || '#F5B700', '#F5B700', '#FFFFFF', '#38BDF8', '#FB7185'];
    for (let i = 0; i < 60; i++) {
      confetti.push({
        x: Math.random() * canvasW,
        y: -10 - Math.random() * canvasH * 0.5,
        vx: (Math.random() - 0.5) * 90,
        vy: 70 + Math.random() * 120,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        w: 6 + Math.random() * 5,
        h: 3 + Math.random() * 3,
        color: colors[i % colors.length],
        life: 3.5 + Math.random() * 2
      });
    }
  }

  function drawTugger(x, y, dir, color, strain, phase, scale) {
    // Stylized athletic silhouette pulling the rope
    // dir = -1 for left team (leaning left), +1 for right team (leaning right)
    const lean = dir * (0.22 + strain * 0.28);
    const bob = Math.sin(phase) * (1.1 + strain * 2.2) * scale;

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);

    // Shadow on floor
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Braced legs
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dir * -4, 10);
    ctx.lineTo(dir * -12, 24);
    ctx.moveTo(dir * 3, 10);
    ctx.lineTo(dir * 10, 24);
    ctx.stroke();

    // Torso leaning back into the pull
    ctx.save();
    ctx.rotate(lean);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-9, -11, 18, 22, 6);
    ctx.fill();

    // Jersey stripe
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(-3, -10, 6, 20);

    // Head + headband
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(0, -19, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.fillRect(-7.5, -22.5, 15, 3.2);

    // Arms reaching toward rope
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(-dir * 15, 0);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  let lastFrame = performance.now();

  function renderFrame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    // Smooth visual interpolation toward server rope position
    displayPos += (serverPos - displayPos) * Math.min(1, dt * 14);
    screenShake = Math.max(0, screenShake - dt * 36);
    ropeVibration = Math.max(0, ropeVibration - dt * 28);

    ctx.save();
    if (screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * screenShake;
      const sy = (Math.random() - 0.5) * screenShake * 0.65;
      ctx.translate(sx, sy);
    }

    ctx.clearRect(-20, -20, canvasW + 40, canvasH + 40);

    const tuggerScale = Math.max(0.62, Math.min(1.65, canvasH / 145));
    const ropeY = canvasH * 0.57;
    const pad = canvasW * 0.12;
    const knotX = getKnotX(displayPos);

    // 1. Arena Floor Split Territories
    const leftGrad = ctx.createLinearGradient(0, 0, canvasW * 0.5, 0);
    leftGrad.addColorStop(0, `${leftColor}40`);
    leftGrad.addColorStop(1, `${leftColor}08`);
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, canvasW * 0.5, canvasH);

    const rightGrad = ctx.createLinearGradient(canvasW * 0.5, 0, canvasW, 0);
    rightGrad.addColorStop(0, `${rightColor}08`);
    rightGrad.addColorStop(1, `${rightColor}40`);
    ctx.fillStyle = rightGrad;
    ctx.fillRect(canvasW * 0.5, 0, canvasW * 0.5, canvasH);

    // Floor horizon stage deck
    const deckY = ropeY + 28 * tuggerScale;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(0, deckY, canvasW, Math.max(0, canvasH - deckY));

    // Danger zone pulse when either team is close to knockout
    if (Math.abs(displayPos) >= 72) {
      const dangerAlpha = 0.12 + 0.1 * Math.sin(now * 0.014);
      ctx.fillStyle = displayPos < 0 ? leftColor : rightColor;
      ctx.globalAlpha = dangerAlpha;
      if (displayPos < 0) ctx.fillRect(0, 0, pad * 1.45, canvasH);
      else ctx.fillRect(canvasW - pad * 1.45, 0, pad * 1.45, canvasH);
      ctx.globalAlpha = 1;
    }

    // 2. Finish Lines & Center Marker
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;

    // Left win line
    ctx.strokeStyle = leftColor;
    ctx.beginPath();
    ctx.moveTo(pad, 12);
    ctx.lineTo(pad, canvasH - 20);
    ctx.stroke();

    // Right win line
    ctx.strokeStyle = rightColor;
    ctx.beginPath();
    ctx.moveTo(canvasW - pad, 12);
    ctx.lineTo(canvasW - pad, canvasH - 20);
    ctx.stroke();

    // Center neutral line
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(canvasW * 0.5, 16);
    ctx.lineTo(canvasW * 0.5, canvasH - 20);
    ctx.stroke();
    ctx.restore();

    // Finish labels
    ctx.font = `800 ${Math.max(10, Math.round(canvasW * 0.025))}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText('GARIS MENANG', pad, canvasH - 7);
    ctx.fillText('GARIS MENANG', canvasW - pad, canvasH - 7);

    // 3. Draw Tuggers (2 anchors on each side connected to rope)
    const leftStrain = Math.min(1, Math.max(0, -serverVel / 50));
    const rightStrain = Math.min(1, Math.max(0, serverVel / 50));
    const phase = now * 0.008;

    const leftAnchor1 = Math.max(24 * tuggerScale, knotX - canvasW * 0.25);
    const leftAnchor2 = Math.max(16 * tuggerScale, knotX - canvasW * 0.39);
    const rightAnchor1 = Math.min(canvasW - 24 * tuggerScale, knotX + canvasW * 0.25);
    const rightAnchor2 = Math.min(canvasW - 16 * tuggerScale, knotX + canvasW * 0.39);

    drawTugger(leftAnchor2, ropeY + 5 * tuggerScale, -1, leftColor, leftStrain, phase, tuggerScale);
    drawTugger(leftAnchor1, ropeY + 5 * tuggerScale, -1, leftColor, leftStrain + 0.15, phase + 1.1, tuggerScale);
    drawTugger(rightAnchor1, ropeY + 5 * tuggerScale, 1, rightColor, rightStrain + 0.15, phase + 0.6, tuggerScale);
    drawTugger(rightAnchor2, ropeY + 5 * tuggerScale, 1, rightColor, rightStrain, phase + 1.7, tuggerScale);

    // 4. Braided Rope with Dynamic Tension Vibration
    const ropeLeftX = -10;
    const ropeRightX = canvasW + 10;
    const vibOffset = Math.sin(now * 0.075) * ropeVibration * 0.35;

    ctx.save();
    // Rope drop shadow
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY + 6);
    ctx.quadraticCurveTo(knotX, ropeY + 6 + vibOffset, ropeRightX, ropeY + 6);
    ctx.stroke();

    // Base hemp rope
    ctx.strokeStyle = '#C89B54';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, ropeY);
    ctx.quadraticCurveTo(knotX, ropeY + vibOffset, ropeRightX, ropeY);
    ctx.stroke();

    // Diagonal braided twist highlights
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

    // 5. Center Championship Flag / Knot Marker
    const knotY = ropeY + vibOffset * 0.5;
    ctx.save();
    ctx.translate(knotX, knotY);

    // Pennant ribbon hanging below knot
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

    // Metallic knot hub
    ctx.fillStyle = '#141822';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#F5B700';
    ctx.stroke();

    // Directional pull chevron inside knot
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayPos < -3 ? '◀' : displayPos > 3 ? '▶' : '★', 0, 1);
    ctx.restore();

    // 6. Update & Draw Flying Viewer Avatar Orbs
    for (let i = avatarOrbs.length - 1; i >= 0; i--) {
      const orb = avatarOrbs[i];
      orb.progress += dt * orb.speed;
      const t = Math.min(1, orb.progress);
      // Ease-out parabolic arc into the rope knot
      const ease = 1 - Math.pow(1 - t, 3);
      orb.x = orb.startX + (knotX - orb.startX) * ease;
      orb.y = orb.startY + (knotY - orb.startY) * ease - Math.sin(t * Math.PI) * 34;

      // Draw orb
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
      ctx.strokeStyle = orb.color;
      ctx.stroke();
      ctx.restore();

      if (t >= 1) {
        spawnImpactBurst(knotX, knotY, orb.color, orb.tier);
        floatTexts.push({
          x: knotX + (Math.random() - 0.5) * 38,
          y: knotY - 18,
          vy: -48 - (orb.tier === 'mega' ? 20 : 0),
          text: `+${formatNumber(orb.power)}`,
          sub: orb.nickname,
          color: orb.tier === 'mega' || orb.tier === 'big' ? '#F5B700' : '#FFFFFF',
          size: orb.tier === 'mega' ? 26 : orb.tier === 'big' ? 21 : 16,
          life: 1.05,
          maxLife: 1.05
        });
        avatarOrbs.splice(i, 1);
      }
    }

    // 7. Particles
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

    // 8. Floating Power Popups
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
      ctx.strokeStyle = 'rgba(10,12,18,0.88)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);

      ctx.font = `700 11px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeText(ft.sub.slice(0, 14), ft.x, ft.y + 13);
      ctx.fillText(ft.sub.slice(0, 14), ft.x, ft.y + 13);
      ctx.restore();
    }

    // 9. Victory Confetti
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
    el.victoryModal.hidden = true;
    confetti.length = 0;
  });
})();
