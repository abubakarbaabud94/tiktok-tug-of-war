# Tarik Tambang Live — Game Interaktif TikTok Live (9:16 Portrait)

Aplikasi web lengkap untuk game **Perang Tim / Tarik Tambang (Tug of War)** interaktif TikTok Live yang siap dipakai di **OBS Studio** maupun **TikTok LIVE Studio**.

## Fitur Utama
- **Overlay Portrait 9:16 (`1080×1920`)**: Responsif proporsional dengan panduan Safe-Zone TikTok agar panduan gift dan Top Gifter tidak tertutup komentar penonton.
- **Mode Latar Fleksibel**: Arena gelap, **Transparan (`?bg=transparent`)** untuk ditumpuk di atas kamera webcam, atau **Chroma Green (`?bg=chroma`)**.
- **Interaksi Lengkap**:
  - **Gift** (Mawar, Finger Heart, Donat, Singa vs TikTok, GG, Topi, Galaxy + dukungan otomatis semua gift lain berdasarkan koin, lengkap dengan deduplikasi combo streak real-time).
  - **Komentar / Chat** (penonton ketik kata kunci tim seperti `api`/`1` atau `es`/`2` untuk gabung & mendorong).
  - **Tap-Tap Layar (Like)**, **Follow Baru**, & **Share Live**.
- **3 Jalur Koneksi Live**:
  1. **Langsung via `@username`** (`tiktok-live-connector` v2.6).
  2. **Bridge WebSocket Client** untuk **TikFinity Desktop** (`ws://localhost:21213/`) atau **IndoFinity**.
  3. **Webhook (`GET`/`POST`) & Inbound WebSocket (`/ws/bridge`)** untuk integrasi bebas.
- **Efek Visual & Suara (SFX)**: Fisika tali dengan momentum & getaran, avatar penonton meluncur ke simpul tali, sistem Combo `1.25x → 2.0x`, Sudden Death, celebration confetti, Top Gifter MVP, dan Web Audio SFX tanpa perlu file MP3 tambahan.
- **Panel Kontrol Studio + Simulator**: Uji coba gift, chat, like, follow, dan Mode Demo Ramai tanpa perlu sedang live.

## Cara Menjalankan
```bash
npm install
npm start
```
Buka:
- **Panel Kontrol Studio & Simulator**: `http://localhost:3000/`
- **OBS / TikTok LIVE Studio Overlay 9:16**: `http://localhost:3000/overlay`

## Cara Pasang di OBS Studio / TikTok LIVE Studio
1. Pastikan kanvas stream diset ke portrait **1080 × 1920** (rasio 9:16).
2. Tambahkan **Browser Source** (OBS) atau **Link / Browser** (TikTok LIVE Studio).
3. Masukkan URL:
   - Mode Arena Penuh: `http://localhost:3000/overlay?bg=arena`
   - Mode Transparan di atas kamera: `http://localhost:3000/overlay?bg=transparent`
4. Set **Width = `1080`**, **Height = `1920`**.
5. Centang **"Control audio via OBS"** bila ingin mengatur volume SFX langsung di mixer OBS.

## Integrasi TikFinity / IndoFinity
### Opsi A — WebSocket Client
1. Buka tab **Koneksi TikTok & Bridge** di Studio.
2. Pilih preset **TikFinity Desktop (`ws://localhost:21213/`)** atau masukkan URL WebSocket IndoFinity.
3. Klik **Hubungkan WebSocket**.

### Opsi B — Webhook (Actions & Events → Send Webhook)
Gunakan endpoint:
- `GET/POST http://localhost:3000/api/webhook/tikfinity?event=gift&uniqueId={uniqueId}&nickname={nickname}&giftName={giftName}&coins={diamondCount}&repeatCount={repeatCount}`
- `POST http://localhost:3000/api/webhook/indofinity` dengan JSON `{ "event": "gift", "data": { "uniqueId": "...", "nickname": "...", "giftName": "Rose", "diamondCount": 1, "repeatCount": 1 } }`

### Opsi C — Inbound WebSocket Server
Kirim payload JSON ke `ws://localhost:3000/ws/bridge`:
```json
{
  "event": "gift",
  "data": {
    "uniqueId": "budi_live",
    "nickname": "Budi",
    "giftName": "Donat",
    "diamondCount": 30,
    "repeatCount": 1
  }
}
```
