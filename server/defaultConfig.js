const PRESETS = {
  fire_vs_ice: {
    id: 'fire_vs_ice',
    label: 'TIM API vs TIM ES',
    arenaTitle: 'TARIK TAMBANG LIVE',
    subtitle: 'KIRIM GIFT & KOMEN UNTUK MENANG!',
    left: {
      name: 'TIM API',
      shortName: 'API',
      emoji: '🔥',
      color: '#E63946',
      colorDark: '#9B1C26',
      keywords: ['api', 'merah', 'kiri', '1', '!api', '!merah', 'fire', 'red'],
      gifts: [
        { key: 'rose', name: 'Mawar', aliases: ['rose', 'mawar'], giftIds: [5655], coins: 1, power: 18, icon: 'rose' },
        { key: 'finger_heart', name: 'Finger Heart', aliases: ['finger heart', 'hati jari', 'heart'], giftIds: [5487], coins: 5, power: 65, icon: 'heart' },
        { key: 'doughnut', name: 'Donat', aliases: ['doughnut', 'donut', 'donat'], giftIds: [5879], coins: 30, power: 260, icon: 'donut' },
        { key: 'lion', name: 'Singa', aliases: ['lion', 'singa', 'dragon', 'naga'], giftIds: [6369], coins: 29999, power: 1800, icon: 'lion' }
      ]
    },
    right: {
      name: 'TIM ES',
      shortName: 'ES',
      emoji: '❄️',
      color: '#1D63ED',
      colorDark: '#123B96',
      keywords: ['es', 'biru', 'kanan', '2', '!es', '!biru', 'ice', 'blue'],
      gifts: [
        { key: 'tiktok', name: 'TikTok', aliases: ['tiktok', 'tik tok'], giftIds: [5269], coins: 1, power: 18, icon: 'tiktok' },
        { key: 'gg', name: 'GG', aliases: ['gg', 'good game', 'ice cream', 'es krim'], giftIds: [6064, 5827], coins: 5, power: 65, icon: 'gg' },
        { key: 'cap', name: 'Topi', aliases: ['cap', 'topi', 'hat', 'perfume', 'parfum'], giftIds: [5658, 5659], coins: 99, power: 260, icon: 'cap' },
        { key: 'universe', name: 'Galaxy', aliases: ['galaxy', 'galaksi', 'universe', 'tiktok universe'], giftIds: [7934, 6592], coins: 1000, power: 1800, icon: 'galaxy' }
      ]
    }
  },
  indo_vs_malay: {
    id: 'indo_vs_malay',
    label: 'INDONESIA vs MALAYSIA',
    arenaTitle: 'DERBY NUSANTARA LIVE',
    subtitle: 'DUKUNG NEGARAMU LEWAT GIFT & CHAT!',
    left: {
      name: 'INDONESIA',
      shortName: 'IDN',
      emoji: '🇮🇩',
      color: '#DC2626',
      colorDark: '#881313',
      keywords: ['indo', 'indonesia', 'garuda', 'idn', '1', '!indo'],
      gifts: [
        { key: 'rose', name: 'Mawar', aliases: ['rose', 'mawar'], giftIds: [5655], coins: 1, power: 18, icon: 'rose' },
        { key: 'finger_heart', name: 'Finger Heart', aliases: ['finger heart', 'heart'], giftIds: [5487], coins: 5, power: 65, icon: 'heart' },
        { key: 'doughnut', name: 'Donat', aliases: ['doughnut', 'donut', 'donat'], giftIds: [5879], coins: 30, power: 260, icon: 'donut' },
        { key: 'lion', name: 'Singa', aliases: ['lion', 'singa'], giftIds: [6369], coins: 29999, power: 1800, icon: 'lion' }
      ]
    },
    right: {
      name: 'MALAYSIA',
      shortName: 'MYS',
      emoji: '🇲🇾',
      color: '#1D4ED8',
      colorDark: '#1E3A8A',
      keywords: ['malay', 'malaysia', 'harimau', 'mys', '2', '!malay'],
      gifts: [
        { key: 'tiktok', name: 'TikTok', aliases: ['tiktok', 'tik tok'], giftIds: [5269], coins: 1, power: 18, icon: 'tiktok' },
        { key: 'gg', name: 'GG', aliases: ['gg', 'ice cream'], giftIds: [6064, 5827], coins: 5, power: 65, icon: 'gg' },
        { key: 'cap', name: 'Topi', aliases: ['cap', 'topi', 'hat'], giftIds: [5658], coins: 99, power: 260, icon: 'cap' },
        { key: 'universe', name: 'Galaxy', aliases: ['galaxy', 'universe'], giftIds: [7934, 6592], coins: 1000, power: 1800, icon: 'galaxy' }
      ]
    }
  },
  cat_vs_dog: {
    id: 'cat_vs_dog',
    label: 'TIM KUCING vs TIM ANJING',
    arenaTitle: 'PERANG ANABUL LIVE',
    subtitle: 'MEOW ATAU GUK? TARIK SAMPAI MENANG!',
    left: {
      name: 'TIM KUCING',
      shortName: 'MEOW',
      emoji: '🐱',
      color: '#EA580C',
      colorDark: '#9A3412',
      keywords: ['kucing', 'meow', 'oyen', 'cat', '1', '!kucing'],
      gifts: [
        { key: 'rose', name: 'Mawar', aliases: ['rose', 'mawar'], giftIds: [5655], coins: 1, power: 18, icon: 'rose' },
        { key: 'finger_heart', name: 'Finger Heart', aliases: ['finger heart', 'heart'], giftIds: [5487], coins: 5, power: 65, icon: 'heart' },
        { key: 'doughnut', name: 'Donat', aliases: ['doughnut', 'donut', 'donat'], giftIds: [5879], coins: 30, power: 260, icon: 'donut' },
        { key: 'lion', name: 'Singa', aliases: ['lion', 'singa'], giftIds: [6369], coins: 29999, power: 1800, icon: 'lion' }
      ]
    },
    right: {
      name: 'TIM ANJING',
      shortName: 'WOOF',
      emoji: '🐶',
      color: '#0284C7',
      colorDark: '#075985',
      keywords: ['anjing', 'guk', 'dog', 'woof', '2', '!anjing'],
      gifts: [
        { key: 'tiktok', name: 'TikTok', aliases: ['tiktok', 'tik tok'], giftIds: [5269], coins: 1, power: 18, icon: 'tiktok' },
        { key: 'gg', name: 'GG', aliases: ['gg', 'ice cream'], giftIds: [6064, 5827], coins: 5, power: 65, icon: 'gg' },
        { key: 'cap', name: 'Topi', aliases: ['cap', 'topi', 'hat'], giftIds: [5658], coins: 99, power: 260, icon: 'cap' },
        { key: 'universe', name: 'Galaxy', aliases: ['galaxy', 'universe'], giftIds: [7934, 6592], coins: 1000, power: 1800, icon: 'galaxy' }
      ]
    }
  },
  ml_vs_ff: {
    id: 'ml_vs_ff',
    label: 'MLBB vs FREE FIRE',
    arenaTitle: 'CLASH OF GAMERS LIVE',
    subtitle: 'BUKTIKAN KOMUNITAS TERKUAT!',
    left: {
      name: 'TIM MLBB',
      shortName: 'MLBB',
      emoji: '⚔️',
      color: '#C81E1E',
      colorDark: '#771D1D',
      keywords: ['ml', 'mlbb', 'mobile', 'moba', '1', '!ml'],
      gifts: [
        { key: 'rose', name: 'Mawar', aliases: ['rose', 'mawar'], giftIds: [5655], coins: 1, power: 18, icon: 'rose' },
        { key: 'finger_heart', name: 'Finger Heart', aliases: ['finger heart', 'heart'], giftIds: [5487], coins: 5, power: 65, icon: 'heart' },
        { key: 'doughnut', name: 'Donat', aliases: ['doughnut', 'donut', 'donat'], giftIds: [5879], coins: 30, power: 260, icon: 'donut' },
        { key: 'lion', name: 'Singa', aliases: ['lion', 'singa'], giftIds: [6369], coins: 29999, power: 1800, icon: 'lion' }
      ]
    },
    right: {
      name: 'TIM FF',
      shortName: 'FF',
      emoji: '🎯',
      color: '#D97706',
      colorDark: '#92400E',
      keywords: ['ff', 'freefire', 'booyah', 'epep', '2', '!ff'],
      gifts: [
        { key: 'tiktok', name: 'TikTok', aliases: ['tiktok', 'tik tok'], giftIds: [5269], coins: 1, power: 18, icon: 'tiktok' },
        { key: 'gg', name: 'GG', aliases: ['gg', 'ice cream'], giftIds: [6064, 5827], coins: 5, power: 65, icon: 'gg' },
        { key: 'cap', name: 'Topi', aliases: ['cap', 'topi', 'hat'], giftIds: [5658], coins: 99, power: 260, icon: 'cap' },
        { key: 'universe', name: 'Galaxy', aliases: ['galaxy', 'universe'], giftIds: [7934, 6592], coins: 1000, power: 1800, icon: 'galaxy' }
      ]
    }
  }
};

function createDefaultConfig() {
  const base = JSON.parse(JSON.stringify(PRESETS.fire_vs_ice));
  return {
    presetId: base.id,
    arenaTitle: base.arenaTitle,
    subtitle: base.subtitle,
    left: base.left,
    right: base.right,
    rules: {
      chatPower: 8,
      likePower: 3,
      likesPerTrigger: 5,
      followPower: 35,
      sharePower: 20,
      unlistedGiftCoinPower: 14,
      maxSingleHitPower: 1800,
      ropeScale: 0.042, // converts power points into rope velocity impulse
      roundDurationSec: 120,
      victoryCooldownSec: 8,
      autoReset: true,
      comboWindowMs: 4500,
      enableSfx: true,
      sfxVolume: 0.7
    },
    overlay: {
      backgroundMode: 'arena', // 'arena' | 'transparent' | 'chroma'
      showLeaderboard: true,
      showTicker: true,
      showGiftGuide: true
    }
  };
}

module.exports = {
  PRESETS,
  createDefaultConfig
};
