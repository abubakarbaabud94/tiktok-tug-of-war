(function () {
  const socket = io();
  let currentConfig = null;
  let currentPresets = [];
  let currentState = null;
  let autoSimEnabled = false;
  let toastTimer = null;

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      t.hidden = true;
    }, 2600);
  }

  function formatNumber(n) {
    return Math.round(Number(n) || 0).toLocaleString('id-ID');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getObsOverlayUrl() {
    const origin = window.location.origin;
    const bg = currentConfig?.overlay?.backgroundMode || 'arena';
    return `${origin}/overlay?bg=${encodeURIComponent(bg)}`;
  }

  function refreshPreviewFrame() {
    const frame = $('overlayPreviewFrame');
    const bg = currentConfig?.overlay?.backgroundMode || 'arena';
    const sz = $('safeZoneToggle').checked ? '&safezone=1' : '';
    const nextSrc = `/overlay?bg=${encodeURIComponent(bg)}${sz}`;
    if (frame.getAttribute('src') !== nextSrc) {
      frame.setAttribute('src', nextSrc);
    }
    $('openOverlayLink').setAttribute('href', `/overlay?bg=${encodeURIComponent(bg)}`);
  }

  // Populate Webhook / WS copy URLs
  function initEndpointUrls() {
    const origin = window.location.origin;
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsOrigin = `${wsProto}//${window.location.host}`;
    $('webhookGiftUrl').value =
      `${origin}/api/webhook/tikfinity?event=gift&uniqueId={uniqueId}&nickname={nickname}&giftName={giftName}&coins={diamondCount}&repeatCount={repeatCount}`;
    $('webhookJsonUrl').value = `${origin}/api/webhook/indofinity`;
    $('inboundWsUrl').value = `${wsOrigin}/ws/bridge`;
  }
  initEndpointUrls();

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      $(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  // Topbar actions
  $('pauseBtn').addEventListener('click', () => socket.emit('game:togglePause'));
  $('resetRoundBtn').addEventListener('click', () => {
    socket.emit('game:resetRound', { clearScoreboard: false });
    showToast('Ronde baru dimulai!');
  });
  $('resetAllBtn').addEventListener('click', () => {
    socket.emit('game:resetRound', { clearScoreboard: true });
    showToast('Skor sesi & leaderboard direset.');
  });
  $('copyObsUrlBtn').addEventListener('click', async () => {
    const url = getObsOverlayUrl();
    try {
      await navigator.clipboard.writeText(url);
      showToast(`URL OBS disalin: ${url}`);
    } catch {
      window.prompt('Salin URL OBS Browser Source (1080×1920):', url);
    }
  });

  // Preview controls
  document.querySelectorAll('[data-bg-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.bgMode;
      socket.emit('game:updateConfig', { overlay: { backgroundMode: mode } });
    });
  });

  $('safeZoneToggle').addEventListener('change', refreshPreviewFrame);

  $('autoSimBtn').addEventListener('click', () => {
    socket.emit('sim:setAuto', { enabled: !autoSimEnabled });
  });

  // Simulator controls
  function getSimNickname() {
    return $('simNickname').value.trim();
  }

  document.querySelectorAll('.mini-act-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      socket.emit('sim:trigger', {
        type: btn.dataset.simType,
        side: btn.dataset.side,
        nickname: getSimNickname(),
        likeCount: 15
      });
    });
  });

  $('simChatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('simChatInput').value.trim();
    if (!text) return;
    socket.emit('sim:trigger', {
      type: 'chat',
      comment: text,
      nickname: getSimNickname()
    });
    $('simChatInput').value = '';
  });

  $('clearLogBtn').addEventListener('click', () => {
    $('eventLogList').innerHTML = `<div class="log-empty">Log dibersihkan.</div>`;
  });

  function renderSimGiftButtons(cfg) {
    $('simLeftTitle').textContent = `${cfg.left.emoji} ${cfg.left.name}`;
    $('simRightTitle').textContent = `${cfg.right.emoji} ${cfg.right.name}`;

    const tierBadge = (power) => {
      if (power >= 800) return '<span class="tier-tag sultan">👑 SULTAN</span>';
      if (power >= 180) return '<span class="tier-tag super">⚡ SUPER</span>';
      if (power >= 45) return '<span class="tier-tag surge">✨ SURGE</span>';
      return '<span class="tier-tag basic">Lv.1</span>';
    };

    const buildButtons = (gifts, side) =>
      gifts
        .map(
          (g) => `
        <button type="button" class="sim-gift-btn ${g.power >= 800 ? 'is-sultan' : g.power >= 180 ? 'is-super' : ''}" data-side="${side}" data-name="${escapeHtml(g.name)}" data-coins="${g.coins}" data-id="${g.giftIds?.[0] || ''}">
          <span class="sim-gift-icon">${window.GameIcons.getGiftIconSvg(g.icon)}</span>
          <span class="sim-gift-meta">
            <span class="sim-gift-top">
              <span class="sim-gift-name">${escapeHtml(g.name)}</span>
              ${tierBadge(g.power)}
            </span>
            <span class="sim-gift-pwr">+${formatNumber(g.power)} PWR</span>
          </span>
        </button>`
        )
        .join('');

    $('simLeftGifts').innerHTML = buildButtons(cfg.left.gifts || [], 'left');
    $('simRightGifts').innerHTML = buildButtons(cfg.right.gifts || [], 'right');

    document.querySelectorAll('.sim-gift-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        socket.emit('sim:trigger', {
          type: 'gift',
          side: btn.dataset.side,
          giftName: btn.dataset.name,
          giftId: btn.dataset.id ? Number(btn.dataset.id) : null,
          coins: Number(btn.dataset.coins || 1),
          repeatCount: 1,
          nickname: getSimNickname()
        });
      });
    });
  }

  function prependLog({ source, user, detail, power, color }) {
    const list = $('eventLogList');
    const empty = list.querySelector('.log-empty');
    if (empty) empty.remove();

    const row = document.createElement('div');
    row.className = 'log-item';
    if (color) row.style.borderLeftColor = color;
    row.innerHTML = `
      <div class="log-item-main">
        <span class="log-source">${escapeHtml(source || 'live')}</span>
        <span class="log-user">${escapeHtml(user)}</span>
        <span class="log-detail">${escapeHtml(detail)}</span>
      </div>
      ${power ? `<span class="log-pwr">+${formatNumber(power)}</span>` : ''}
    `;
    list.prepend(row);
    while (list.children.length > 40) list.lastElementChild.remove();
  }

  // TikTok Live Direct Connect
  function setFeedback(id, ok, msg) {
    const box = $(id);
    box.hidden = false;
    box.className = `feedback-box ${ok ? 'ok' : 'err'}`;
    box.textContent = msg;
  }

  // Safe fetch helper that gracefully handles non-JSON responses
  async function safeFetchJson(url, options) {
    const res = await fetch(url, options);
    const raw = await res.text();
    let json = null;
    try {
      json = raw ? JSON.parse(raw) : {};
    } catch {
      json = { ok: false, error: `Server mengembalikan HTTP ${res.status} (${raw.slice(0, 80) || res.statusText})` };
    }
    return { res, json };
  }

  $('tiktokConnectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('tiktokUsername').value.trim();
    const apiKey = $('eulerApiKey').value.trim();
    $('tiktokConnectBtn').disabled = true;
    $('tiktokConnectBtn').textContent = 'Menghubungkan...';
    try {
      const { res, json } = await safeFetchJson('/api/tiktok/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, apiKey })
      });
      if (!res.ok || !json.ok) {
        setFeedback('tiktokFeedback', false, json.error || 'Gagal terhubung ke TikTok Live.');
      } else {
        setFeedback('tiktokFeedback', true, `Berhasil terhubung ke Live @${json.status.tiktok.username}!`);
      }
    } catch (err) {
      setFeedback('tiktokFeedback', false, err.message);
    } finally {
      $('tiktokConnectBtn').disabled = false;
      $('tiktokConnectBtn').textContent = 'Hubungkan TikTok Live';
    }
  });

  $('tiktokDisconnectBtn').addEventListener('click', async () => {
    await fetch('/api/tiktok/disconnect', { method: 'POST' });
    setFeedback('tiktokFeedback', true, 'Koneksi TikTok Live diputus.');
  });

  // External WebSocket Bridge (TikFinity / IndoFinity)
  document.querySelectorAll('[data-ws-url]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('wsBridgeUrl').value = btn.dataset.wsUrl;
      $('wsBridgeProvider').value = btn.dataset.wsProvider;
    });
  });

  $('wsBridgeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = $('wsBridgeUrl').value.trim();
    const provider = $('wsBridgeProvider').value;
    $('wsConnectBtn').disabled = true;
    $('wsConnectBtn').textContent = 'Menghubungkan...';
    try {
      const { res, json } = await safeFetchJson('/api/bridge/ws/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, provider })
      });
      if (!res.ok || !json.ok) {
        setFeedback('wsFeedback', false, json.error || 'Gagal koneksi ke WebSocket.');
      } else {
        setFeedback('wsFeedback', true, `Terhubung ke Bridge ${provider.toUpperCase()} (${url})`);
      }
    } catch (err) {
      setFeedback('wsFeedback', false, err.message);
    } finally {
      $('wsConnectBtn').disabled = false;
      $('wsConnectBtn').textContent = 'Hubungkan WebSocket';
    }
  });

  $('wsDisconnectBtn').addEventListener('click', async () => {
    await fetch('/api/bridge/ws/disconnect', { method: 'POST' });
    setFeedback('wsFeedback', true, 'Bridge WebSocket diputus.');
  });

  // Copy buttons & Test Webhook
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const input = $(btn.dataset.copyTarget);
      try {
        await navigator.clipboard.writeText(input.value);
        showToast('URL berhasil disalin!');
      } catch {
        input.select();
        document.execCommand('copy');
        showToast('URL disalin!');
      }
    });
  });

  $('testWebhookBtn').addEventListener('click', async () => {
    try {
      const { res, json } = await safeFetchJson('/api/webhook/tikfinity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'gift',
          data: {
            uniqueId: 'tes_webhook',
            nickname: 'Webhook Tester',
            giftName: currentConfig?.left?.gifts?.[2]?.name || 'Donat',
            diamondCount: 30,
            repeatCount: 1
          }
        })
      });
      if (res.ok && json.ok && json.accepted) {
        setFeedback('webhookFeedback', true, `Webhook sukses! Aksi "${json.event.label}" (+${json.event.power} PWR) masuk ke game.`);
      } else {
        setFeedback('webhookFeedback', false, json.error || 'Webhook terkirim tetapi ronde sedang tidak aktif.');
      }
    } catch (err) {
      setFeedback('webhookFeedback', false, err.message);
    }
  });

  // Customize form & Presets
  function renderPresets(presets, activeId) {
    $('presetList').innerHTML = presets
      .map(
        (p) => `
      <button type="button" class="preset-btn ${p.id === activeId ? 'active' : ''}" data-preset-id="${p.id}">
        <span><strong>${escapeHtml(p.leftEmoji)} ${escapeHtml(p.leftName)}</strong> vs <strong>${escapeHtml(p.rightEmoji)} ${escapeHtml(p.rightName)}</strong></span>
        <span class="preset-swatches">
          <span class="swatch" style="background:${p.leftColor}"></span>
          <span class="swatch" style="background:${p.rightColor}"></span>
        </span>
      </button>`
      )
      .join('');

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        socket.emit('game:applyPreset', btn.dataset.presetId);
        showToast('Preset tema diterapkan!');
      });
    });
  }

  function fillConfigForm(cfg) {
    $('cfgArenaTitle').value = cfg.arenaTitle || '';
    $('cfgSubtitle').value = cfg.subtitle || '';

    $('cfgLeftName').value = cfg.left.name || '';
    $('cfgLeftEmoji').value = cfg.left.emoji || '';
    $('cfgLeftColor').value = cfg.left.color || '#E63946';
    $('cfgLeftKeywords').value = (cfg.left.keywords || []).join(', ');

    $('cfgRightName').value = cfg.right.name || '';
    $('cfgRightEmoji').value = cfg.right.emoji || '';
    $('cfgRightColor').value = cfg.right.color || '#1D63ED';
    $('cfgRightKeywords').value = (cfg.right.keywords || []).join(', ');

    const renderGiftEditors = (containerId, gifts, side) => {
      $(containerId).innerHTML = (gifts || [])
        .map(
          (g, i) => `
        <div class="gift-edit-row">
          <span class="mini-svg">${window.GameIcons.getGiftIconSvg(g.icon)}</span>
          <input type="text" data-gift-side="${side}" data-gift-idx="${i}" data-gift-field="name" value="${escapeHtml(g.name)}" aria-label="Nama Gift" />
          <input type="number" min="1" max="5000" data-gift-side="${side}" data-gift-idx="${i}" data-gift-field="power" value="${g.power}" aria-label="Power Gift" />
        </div>`
        )
        .join('');
    };

    renderGiftEditors('cfgLeftGifts', cfg.left.gifts, 'left');
    renderGiftEditors('cfgRightGifts', cfg.right.gifts, 'right');

    $('cfgDuration').value = cfg.rules.roundDurationSec;
    $('cfgChatPower').value = cfg.rules.chatPower;
    $('cfgLikePower').value = cfg.rules.likePower;
    $('cfgFollowPower').value = cfg.rules.followPower;
    $('cfgAutoReset').checked = cfg.rules.autoReset !== false;
    $('cfgEnableSfx').checked = cfg.rules.enableSfx !== false;
    $('cfgShowLeaderboard').checked = cfg.overlay?.showLeaderboard !== false;
  }

  $('configForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!currentConfig) return;

    const cloneGifts = (side) => {
      const list = JSON.parse(JSON.stringify(currentConfig[side].gifts || []));
      document.querySelectorAll(`[data-gift-side="${side}"]`).forEach((input) => {
        const idx = Number(input.dataset.giftIdx);
        const field = input.dataset.giftField;
        if (list[idx]) {
          list[idx][field] = field === 'power' ? Math.max(1, Number(input.value) || 1) : input.value.trim();
        }
      });
      return list;
    };

    const parseKw = (str) =>
      str
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

    const patch = {
      arenaTitle: $('cfgArenaTitle').value.trim() || 'TARIK TAMBANG LIVE',
      subtitle: $('cfgSubtitle').value.trim(),
      left: {
        ...currentConfig.left,
        name: $('cfgLeftName').value.trim() || 'TIM KIRI',
        emoji: $('cfgLeftEmoji').value.trim() || '🔥',
        color: $('cfgLeftColor').value,
        keywords: parseKw($('cfgLeftKeywords').value),
        gifts: cloneGifts('left')
      },
      right: {
        ...currentConfig.right,
        name: $('cfgRightName').value.trim() || 'TIM KANAN',
        emoji: $('cfgRightEmoji').value.trim() || '❄️',
        color: $('cfgRightColor').value,
        keywords: parseKw($('cfgRightKeywords').value),
        gifts: cloneGifts('right')
      },
      rules: {
        roundDurationSec: Math.max(20, Number($('cfgDuration').value) || 120),
        chatPower: Math.max(1, Number($('cfgChatPower').value) || 8),
        likePower: Math.max(1, Number($('cfgLikePower').value) || 3),
        followPower: Math.max(1, Number($('cfgFollowPower').value) || 35),
        autoReset: $('cfgAutoReset').checked,
        enableSfx: $('cfgEnableSfx').checked
      },
      overlay: {
        showLeaderboard: $('cfgShowLeaderboard').checked
      }
    };

    socket.emit('game:updateConfig', patch);
    setFeedback('configFeedback', true, 'Pengaturan disimpan dan langsung sinkron ke OBS Overlay!');
    showToast('Pengaturan tersimpan!');
  });

  // Leaderboard table renderer
  function renderSessionLeaderboard(list) {
    const tbody = $('sessionLbBody');
    if (!Array.isArray(list) || list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="table-empty">Belum ada data penonton pada sesi ini.</td></tr>`;
      return;
    }
    tbody.innerHTML = list
      .map((u, i) => {
        const teamCfg = u.team === 'right' ? currentConfig?.right : currentConfig?.left;
        const color = teamCfg?.color || '#334155';
        const teamName = teamCfg?.name || u.team;
        return `
        <tr>
          <td><strong>#${i + 1}</strong></td>
          <td><strong>${escapeHtml(u.nickname)}</strong> <span style="color:#64748b;font-size:12px">@${escapeHtml(u.uniqueId)}</span></td>
          <td><span class="team-pill" style="background:${color}">${escapeHtml(teamName)}</span></td>
          <td>${formatNumber(u.giftCount)}</td>
          <td>${formatNumber(u.totalCoins)}</td>
          <td><strong>+${formatNumber(u.totalPower)}</strong></td>
        </tr>`;
      })
      .join('');
  }

  function applyConfigUI(cfg) {
    currentConfig = cfg;
    document.documentElement.style.setProperty('--left-color', cfg.left.color);
    document.documentElement.style.setProperty('--right-color', cfg.right.color);

    document.querySelectorAll('[data-bg-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.bgMode === (cfg.overlay?.backgroundMode || 'arena'));
    });

    renderSimGiftButtons(cfg);
    fillConfigForm(cfg);
    if (currentPresets.length) renderPresets(currentPresets, cfg.presetId);
    refreshPreviewFrame();
  }

  function applyBridgeStatus(status) {
    const tt = status.tiktok;
    const ws = status.externalWs;

    const ttBadge = $('tiktokBadge');
    ttBadge.className = `badge ${tt.connected ? 'connected' : tt.connecting ? 'connecting' : 'neutral'}`;
    ttBadge.textContent = tt.connected
      ? `LIVE @${tt.username}`
      : tt.connecting
        ? 'Menghubungkan...'
        : 'Terputus';
    $('tiktokDisconnectBtn').disabled = !tt.connected && !tt.connecting;

    const wsBadge = $('wsBridgeBadge');
    wsBadge.className = `badge ${ws.connected ? 'connected' : ws.connecting ? 'connecting' : 'neutral'}`;
    wsBadge.textContent = ws.connected
      ? `Terhubung (${ws.provider})`
      : ws.connecting
        ? 'Menghubungkan...'
        : 'Terputus';
    $('wsDisconnectBtn').disabled = !ws.connected && !ws.connecting;

    const pill = $('connStatusPill');
    const anyOnline = tt.connected || ws.connected;
    pill.classList.toggle('online', anyOnline);
    if (tt.connected) {
      $('connStatusText').textContent = `LIVE @${tt.username}`;
    } else if (ws.connected) {
      $('connStatusText').textContent = `Bridge ${ws.provider.toUpperCase()} Aktif`;
    } else {
      $('connStatusText').textContent = 'Mode Offline / Simulasi';
    }
  }

  // Socket.IO listeners
  socket.on('game:state', (snapshot) => {
    currentState = snapshot.state;
    currentPresets = snapshot.presets || [];
    applyConfigUI(snapshot.config);

    $('roundStatusTag').textContent = `RONDE ${snapshot.state.roundNumber} • ${snapshot.state.status.toUpperCase()}`;
    $('pauseBtn').textContent = snapshot.state.status === 'paused' ? '▶ Lanjut' : '⏸ Jeda';
    $('simLeftPower').textContent = `${formatNumber(snapshot.state.leftPower)} PWR`;
    $('simRightPower').textContent = `${formatNumber(snapshot.state.rightPower)} PWR`;

    $('kpiGifts').textContent = formatNumber(snapshot.state.totalGifts);
    $('kpiLikes').textContent = formatNumber(snapshot.state.totalLikes);
    $('kpiChats').textContent = formatNumber(snapshot.state.totalChats);
    $('kpiFollows').textContent = formatNumber(snapshot.state.totalFollows);

    renderSessionLeaderboard(snapshot.sessionLeaderboard);
  });

  socket.on('game:config', applyConfigUI);

  socket.on('game:tick', (tick) => {
    $('simLeftPower').textContent = `${formatNumber(tick.leftPower)} PWR`;
    $('simRightPower').textContent = `${formatNumber(tick.rightPower)} PWR`;
    if (typeof tick.totalGifts === 'number') $('kpiGifts').textContent = formatNumber(tick.totalGifts);
    if (typeof tick.totalLikes === 'number') $('kpiLikes').textContent = formatNumber(tick.totalLikes);
    if (typeof tick.totalChats === 'number') $('kpiChats').textContent = formatNumber(tick.totalChats);
    if (typeof tick.totalFollows === 'number') $('kpiFollows').textContent = formatNumber(tick.totalFollows);
  });

  socket.on('game:action', (action) => {
    prependLog({
      source: action.source,
      user: action.user.nickname,
      detail: `${action.label} → ${action.teamName}`,
      power: action.power,
      color: action.teamColor
    });
  });

  socket.on('game:passiveChat', (chat) => {
    prependLog({
      source: chat.source,
      user: chat.user.nickname,
      detail: `Chat (tanpa tim): "${chat.comment}"`
    });
  });

  socket.on('game:leaderboards', (lbs) => {
    renderSessionLeaderboard(lbs.sessionLeaderboard);
  });

  socket.on('bridge:status', applyBridgeStatus);

  socket.on('bridge:log', (entry) => {
    prependLog({
      source: entry.source,
      user: entry.level === 'error' ? 'ERROR' : 'SISTEM',
      detail: entry.message,
      color: entry.level === 'error' ? '#DC2626' : '#16A34A'
    });
  });

  socket.on('sim:autoStatus', ({ enabled }) => {
    autoSimEnabled = Boolean(enabled);
    const btn = $('autoSimBtn');
    btn.classList.toggle('active', autoSimEnabled);
    btn.textContent = autoSimEnabled ? '⏹ Hentikan Demo' : '▶ Mode Demo Ramai';
  });
})();
