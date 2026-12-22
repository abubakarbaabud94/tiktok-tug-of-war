(function (global) {
  const GIFT_SVGS = {
    rose: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#3B1019"/>
      <path d="M18 29V18" stroke="#22C55E" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M18 24C14 24 12.5 21.5 13 19.5C15.2 19.5 17.5 21 18 24Z" fill="#22C55E"/>
      <path d="M18 22.5C21.8 22.5 23.5 20.2 23 18.2C20.8 18.2 18.6 19.7 18 22.5Z" fill="#16A34A"/>
      <circle cx="18" cy="13.5" r="6.5" fill="#E11D48"/>
      <path d="M13.5 12.5C14.5 9.2 21.5 9.2 22.5 12.5C22.8 15.8 19.5 17.8 18 17.8C16.5 17.8 13.2 15.8 13.5 12.5Z" fill="#FB7185"/>
      <path d="M15.8 12.6C16.8 10.8 19.6 11.2 20 13.1C19.2 14.8 16.5 14.8 15.8 12.6Z" fill="#BE123C"/>
    </svg>`,
    heart: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#3A1424"/>
      <path d="M18 27.5C18 27.5 8.5 21.6 8.5 14.8C8.5 11.4 11.2 9 14.2 9C16.1 9 17.4 10 18 11.3C18.6 10 19.9 9 21.8 9C24.8 9 27.5 11.4 27.5 14.8C27.5 21.6 18 27.5 18 27.5Z" fill="#F43F5E"/>
      <path d="M13.5 12.4C12.2 12.7 11.3 13.8 11.4 15.2" stroke="#FFE4E6" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    donut: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#3B2314"/>
      <circle cx="18" cy="18.5" r="10.5" fill="#D97706"/>
      <path d="M8 17.5C8.5 11.8 13 8 18 8C23 8 27.5 11.8 28 17.5C26 19.2 24.5 17 22.8 18.8C21 20.5 19.4 18 17.8 19.4C16 20.8 14.4 18.4 12.5 19.5C10.5 20.6 8.8 18.8 8 17.5Z" fill="#FB7185"/>
      <circle cx="18" cy="18.5" r="3.8" fill="#3B2314"/>
      <rect x="13" y="11" width="3" height="1.5" rx="0.7" transform="rotate(-25 13 11)" fill="#FEF08A"/>
      <rect x="20" y="11" width="3" height="1.5" rx="0.7" transform="rotate(28 20 11)" fill="#BAE6FD"/>
      <rect x="22" y="15" width="3" height="1.5" rx="0.7" transform="rotate(-15 22 15)" fill="#FDE047"/>
    </svg>`,
    lion: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#3E2408"/>
      <circle cx="18" cy="18" r="11.5" fill="#B45309"/>
      <circle cx="18" cy="18" r="8.2" fill="#F59E0B"/>
      <circle cx="13" cy="12" r="2.6" fill="#F59E0B"/>
      <circle cx="23" cy="12" r="2.6" fill="#F59E0B"/>
      <circle cx="15.2" cy="16.8" r="1.4" fill="#1C1917"/>
      <circle cx="20.8" cy="16.8" r="1.4" fill="#1C1917"/>
      <path d="M16.2 19.8H19.8L18 22L16.2 19.8Z" fill="#78350F"/>
      <path d="M15.5 23.2C16.8 24.4 19.2 24.4 20.5 23.2" stroke="#78350F" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M14 9.5L16 7L18 9L20 7L22 9.5H14Z" fill="#FDE047"/>
    </svg>`,
    tiktok: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#111827"/>
      <path d="M20.6 9.5V21.2C20.6 23.7 18.6 25.8 16 25.8C13.4 25.8 11.4 23.7 11.4 21.2C11.4 18.7 13.4 16.6 16 16.6C16.5 16.6 17 16.7 17.4 16.9V19.6C17 19.4 16.5 19.3 16 19.3C14.9 19.3 14 20.1 14 21.2C14 22.3 14.9 23.1 16 23.1C17.1 23.1 18 22.3 18 21.2V9.5H20.6Z" fill="#22D3EE" transform="translate(-1,-0.8)"/>
      <path d="M20.6 9.5V21.2C20.6 23.7 18.6 25.8 16 25.8C13.4 25.8 11.4 23.7 11.4 21.2C11.4 18.7 13.4 16.6 16 16.6C16.5 16.6 17 16.7 17.4 16.9V19.6C17 19.4 16.5 19.3 16 19.3C14.9 19.3 14 20.1 14 21.2C14 22.3 14.9 23.1 16 23.1C17.1 23.1 18 22.3 18 21.2V9.5H20.6Z" fill="#F43F5E" transform="translate(1,0.8)"/>
      <path d="M20.6 9.5C21.2 12.1 23.2 13.8 25.8 14V16.6C23.8 16.5 22 15.8 20.6 14.7V21.2C20.6 23.7 18.6 25.8 16 25.8C13.4 25.8 11.4 23.7 11.4 21.2C11.4 18.7 13.4 16.6 16 16.6C16.5 16.6 17 16.7 17.4 16.9V19.6C17 19.4 16.5 19.3 16 19.3C14.9 19.3 14 20.1 14 21.2C14 22.3 14.9 23.1 16 23.1C17.1 23.1 18 22.3 18 21.2V9.5H20.6Z" fill="#FFFFFF"/>
    </svg>`,
    gg: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#102542"/>
      <rect x="6.5" y="10.5" width="23" height="15" rx="4.5" fill="#2563EB"/>
      <text x="18" y="21.5" text-anchor="middle" fill="#FFFFFF" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="13" letter-spacing="0.5">GG</text>
    </svg>`,
    cap: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#102A43"/>
      <path d="M9 21C9 14.8 13 11 18 11C23 11 26.5 14.8 26.5 21H9Z" fill="#38BDF8"/>
      <path d="M18 11C20.5 11 22.5 14.8 22.5 21H13.5C13.5 14.8 15.5 11 18 11Z" fill="#0284C7"/>
      <path d="M8 21H28.5C29.8 21 30.2 22.6 28.8 23.4C25.5 25 13 24.8 8 23.2V21Z" fill="#F8FAFC"/>
    </svg>`,
    galaxy: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#0D1F3C"/>
      <ellipse cx="18" cy="18" rx="13" ry="4.5" transform="rotate(-24 18 18)" stroke="#38BDF8" stroke-width="2.2"/>
      <circle cx="18" cy="18" r="6.2" fill="#F59E0B"/>
      <circle cx="16.2" cy="16.2" r="2" fill="#FEF08A"/>
      <circle cx="27" cy="11" r="1.6" fill="#FFFFFF"/>
      <circle cx="10" cy="24" r="1.3" fill="#BAE6FD"/>
    </svg>`,
    gift: `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="17" fill="#2A2010"/>
      <rect x="10" y="15" width="16" height="12" rx="2" fill="#F59E0B"/>
      <rect x="8.5" y="12" width="19" height="4.5" rx="1.5" fill="#FBBF24"/>
      <rect x="16.5" y="12" width="3" height="15" fill="#DC2626"/>
      <path d="M18 12C15 12 13 10.5 13.5 9C14 7.5 16.5 8.5 18 12Z" fill="#EF4444"/>
      <path d="M18 12C21 12 23 10.5 22.5 9C22 7.5 19.5 8.5 18 12Z" fill="#EF4444"/>
    </svg>`,
    chat: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 5.5C4 4.4 4.9 3.5 6 3.5H18C19.1 3.5 20 4.4 20 5.5V14.5C20 15.6 19.1 16.5 18 16.5H10L6 20V16.5H6C4.9 16.5 4 15.6 4 14.5V5.5Z" fill="currentColor"/>
    </svg>`,
    like: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 20.5C12 20.5 4 15.4 4 9.6C4 6.8 6.2 4.8 8.7 4.8C10.3 4.8 11.4 5.6 12 6.8C12.6 5.6 13.7 4.8 15.3 4.8C17.8 4.8 20 6.8 20 9.6C20 15.4 12 20.5 12 20.5Z" fill="#F43F5E"/>
    </svg>`,
    follow: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="10" cy="8" r="3.8" fill="#22C55E"/>
      <path d="M3.5 19C3.5 15.5 6.4 13.5 10 13.5C13.6 13.5 16.5 15.5 16.5 19H3.5Z" fill="#22C55E"/>
      <path d="M18 8V14M15 11H21" stroke="#22C55E" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,
    share: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M14 5L21 11.5L14 18V14C9.5 14 6.2 15.5 4 19C4.8 13.8 7.8 9.8 14 9V5Z" fill="#38BDF8"/>
    </svg>`
  };

  function getGiftIconSvg(iconKey) {
    return GIFT_SVGS[iconKey] || GIFT_SVGS.gift;
  }

  global.GameIcons = {
    getGiftIconSvg
  };
})(window);
