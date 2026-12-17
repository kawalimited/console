# Minecraft Command Console — Pterodactyl

Website **monitoring read-only & command console** untuk Minecraft Server yang mengirim command langsung melalui **Pterodactyl Client API** (tanpa WebSocket / live log stream dan tanpa tombol power management `start`, `stop`, `restart`, `kill`).

## Environment Variables (Vercel)

```env
PTERODACTYL_URL=https://panel.example.com
PTERODACTYL_API_KEY=ptlc_your_client_api_key
PTERODACTYL_SERVER_ID=your_8char_server_id
```

Pastikan Client API Key (`ptlc_...`) memiliki izin `control.console` dan kolom **Allowed IPs** dikosongkan.

## API Backend

| Route | Method | Fungsi |
| :--- | :--- | :--- |
| `/api/server` | `GET` | Mengambil nama server, IP:Port, status, CPU, RAM, dan Disk dari Pterodactyl. |
| `/api/command` | `POST` | Mengirim command langsung ke `/api/client/servers/{id}/command` (menolak `start`, `stop`, `restart`, `kill`). |
