# Minecraft Live Console — Pterodactyl

Website **monitoring read-only & Live Console** untuk Minecraft Server yang terintegrasi langsung dengan **Pterodactyl Client API** dan **Pterodactyl WebSocket** (Wings).

> **Penting:** Website ini **tidak memiliki** tombol Start, Stop, Restart, Kill, atau panel Power Controls dalam bentuk apa pun. Semua interaksi dilakukan melalui satu input command console.

## Fitur Utama

- **Live Console Real-Time**: Streaming log langsung dari WebSocket Pterodactyl Wings tanpa refresh.
- **Satu Input Command**: Mendukung Enter & tombol `Send`, riwayat command (`ArrowUp` / `ArrowDown` dan daftar klik), auto-scroll, pause/resume auto-scroll, clear tampilan lokal, dan copy seluruh log.
- **Pewarnaan Level Log & Timestamp**: Warna berbeda untuk `INFO`, `WARN`, `ERROR`, `DEBUG`, `SYSTEM`, dan `CMD`.
- **Reconnect & Renew Token Otomatis**: Memperbarui JWT WebSocket saat event `token expiring` / `token expired` dan reconnect otomatis bila koneksi terputus.
- **Dashboard Informasi Read-Only**: Nama server, IP & Port Minecraft, status server, CPU, RAM, Disk, status koneksi API, dan status WebSocket.
- **Keamanan API Key**: `PTERODACTYL_API_KEY` hanya dipakai di Backend API Routes (`src/app/api/*`) dan tidak pernah terekspos ke browser.

## Catatan Command vs Power Management

- `stop`: Merupakan **command bawaan Minecraft** yang dikirim lewat `/api/client/servers/{id}/command` untuk mematikan server secara normal.
- `start`, `restart`, dan `kill`: Merupakan tindakan **power management Pterodactyl** (`/power`), bukan command Minecraft vanilla bawaan. Jika diketik, backend mengembalikan penjelasan jujur (HTTP 422) dan **tidak** berpura-pura command berhasil.

## Environment Variables

Salin `.env.example` menjadi `.env.local` (untuk lokal) atau masukkan di **Settings → Environment Variables** di Vercel:

```env
PTERODACTYL_URL=https://panel.example.com
PTERODACTYL_API_KEY=ptlc_your_client_api_key
PTERODACTYL_SERVER_ID=your_8char_server_id
```

### Izin Client API Key yang Dibutuhkan
Buat **Account / Client API Key** (`ptlc_...`) di panel Pterodactyl:
- `control.console` (mengirim command)
- `websocket.connect` (streaming live console)
- Read access ke server tersebut

## Penting: Konfigurasi CORS Wings untuk WebSocket

Browser terhubung langsung ke URL `wss://node:8080/api/servers/{uuid}/ws` menggunakan **token sementara (~10 menit)** yang diambil backend dari Pterodactyl.

Agar browser di domain Vercel/custom domain diizinkan oleh Wings, pastikan file `/etc/pterodactyl/config.yml` pada node Wings mengizinkan origin website Anda:

```yaml
allowed_origins:
  - "https://domain-vercel-anda.vercel.app"
```

(Restart Wings setelah mengubah `config.yml`.)

## Cara Deploy dari HP (GitHub + Vercel)

1. Ekstrak file ZIP ini (misal lewat ZArchiver / Files).
2. Buat repository baru di GitHub melalui browser HP (aktifkan mode **Desktop Site** bila perlu).
3. Upload seluruh isi folder proyek ke repository GitHub tersebut.
4. Buka [vercel.com](https://vercel.com), login dengan GitHub, lalu pilih **Add New → Project**.
5. Import repository yang baru dibuat.
6. Di bagian **Environment Variables**, tambahkan:
   - `PTERODACTYL_URL`
   - `PTERODACTYL_API_KEY`
   - `PTERODACTYL_SERVER_ID`
7. Tekan **Deploy**.

## Struktur API Backend

| Route | Method | Fungsi |
| :--- | :--- | :--- |
| `/api/server` | `GET` | Mengambil nama server, IP:Port, limit & penggunaan CPU/RAM/Disk dari Pterodactyl. |
| `/api/websocket` | `GET` | Mengambil token JWT sementara & URL `wss://` untuk koneksi Live Console Wings. |
| `/api/command` | `POST` | Mengirim command ke `/api/client/servers/{id}/command` (menolak simulasi power command). |
