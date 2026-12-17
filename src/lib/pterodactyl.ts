import type { ServerInfoResponse, ServerState } from "@/lib/types";

interface PterodactylConfig {
  baseUrl: string;
  apiKey: string;
  serverId: string;
}

export class PterodactylConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PterodactylConfigError";
  }
}

export class PterodactylApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "PterodactylApiError";
    this.status = status;
  }
}

export function getPterodactylConfig(): PterodactylConfig {
  const rawUrl = process.env.PTERODACTYL_URL?.trim() ?? "";
  const apiKey = process.env.PTERODACTYL_API_KEY?.trim() ?? "";
  const serverId = process.env.PTERODACTYL_SERVER_ID?.trim() ?? "";

  const missing: string[] = [];
  if (!rawUrl) missing.push("PTERODACTYL_URL");
  if (!apiKey) missing.push("PTERODACTYL_API_KEY");
  if (!serverId) missing.push("PTERODACTYL_SERVER_ID");

  if (missing.length > 0) {
    throw new PterodactylConfigError(
      `Environment variable belum lengkap: ${missing.join(", ")}.`
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new PterodactylConfigError(
      "PTERODACTYL_URL tidak valid. Contoh yang benar: https://panel.example.com"
    );
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new PterodactylConfigError(
      "PTERODACTYL_URL harus menggunakan protokol https:// atau http://."
    );
  }

  const baseUrl = rawUrl.replace(/\/+$/, "");
  return { baseUrl, apiKey, serverId };
}

function buildHeaders(apiKey: string, hasBody: boolean): HeadersInit {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
    "User-Agent": "Minecraft-Live-Console/1.0",
  };
  if (hasBody) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  const contentType = res.headers.get("content-type") ?? "";
  const rawText = await res.text().catch(() => "");

  if (contentType.includes("application/json") || rawText.trim().startsWith("{")) {
    try {
      const body = JSON.parse(rawText) as {
        errors?: Array<{ detail?: string; code?: string }>;
      };
      if (Array.isArray(body?.errors) && body.errors.length > 0) {
        const detail = body.errors[0]?.detail;
        if (typeof detail === "string" && detail.trim()) {
          return detail.trim();
        }
      }
    } catch {
      // Fallback below
    }
  }

  const lower = rawText.toLowerCase();
  if (
    res.status === 403 &&
    (lower.includes("cloudflare") ||
      lower.includes("cf-ray") ||
      lower.includes("just a moment") ||
      lower.includes("<html"))
  ) {
    return "Request diblokir oleh Cloudflare/WAF atau firewall panel (HTTP 403 HTML, bukan respons JSON Pterodactyl).";
  }

  return fallback;
}

export async function pteroFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const { baseUrl, apiKey } = getPterodactylConfig();
  const url = `${baseUrl}${path}`;
  const hasBody = init.body !== undefined && init.body !== null;

  const response = await fetch(url, {
    ...init,
    headers: {
      ...buildHeaders(apiKey, hasBody),
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });

  return response;
}

function normalizeState(value: unknown): ServerState {
  if (
    value === "running" ||
    value === "offline" ||
    value === "starting" ||
    value === "stopping"
  ) {
    return value;
  }
  return "unknown";
}

export async function fetchServerOverview(): Promise<ServerInfoResponse> {
  const { serverId } = getPterodactylConfig();
  const encodedId = encodeURIComponent(serverId);

  const [detailsRes, resourcesRes] = await Promise.all([
    pteroFetch(`/api/client/servers/${encodedId}`),
    pteroFetch(`/api/client/servers/${encodedId}/resources`),
  ]);

  if (!detailsRes.ok) {
    const msg = await readErrorMessage(
      detailsRes,
      `Gagal membaca detail server (HTTP ${detailsRes.status}).`
    );
    throw new PterodactylApiError(msg, detailsRes.status);
  }

  if (!resourcesRes.ok) {
    const msg = await readErrorMessage(
      resourcesRes,
      `Gagal membaca penggunaan resource (HTTP ${resourcesRes.status}).`
    );
    throw new PterodactylApiError(msg, resourcesRes.status);
  }

  const detailsJson = await detailsRes.json();
  const resourcesJson = await resourcesRes.json();

  const attrs = detailsJson?.attributes ?? {};
  const limits = attrs?.limits ?? {};
  const allocations: Array<{
    attributes?: {
      ip?: string;
      ip_alias?: string | null;
      port?: number;
      is_default?: boolean;
    };
  }> = attrs?.relationships?.allocations?.data ?? [];

  const defaultAlloc =
    allocations.find((a) => a.attributes?.is_default)?.attributes ??
    allocations[0]?.attributes;

  const resAttrs = resourcesJson?.attributes ?? {};
  const metrics = resAttrs?.resources ?? {};

  return {
    configured: true,
    name: typeof attrs.name === "string" ? attrs.name : serverId,
    identifier: typeof attrs.identifier === "string" ? attrs.identifier : serverId,
    uuid: typeof attrs.uuid === "string" ? attrs.uuid : "",
    ip: defaultAlloc?.ip_alias || defaultAlloc?.ip || "-",
    port: typeof defaultAlloc?.port === "number" ? defaultAlloc.port : null,
    node: typeof attrs.node === "string" ? attrs.node : "-",
    limits: {
      memoryMb: typeof limits.memory === "number" ? limits.memory : 0,
      diskMb: typeof limits.disk === "number" ? limits.disk : 0,
      cpuPercent: typeof limits.cpu === "number" ? limits.cpu : 0,
    },
    resources: {
      state: normalizeState(resAttrs.current_state),
      cpuAbsolute:
        typeof metrics.cpu_absolute === "number" ? metrics.cpu_absolute : 0,
      memoryBytes:
        typeof metrics.memory_bytes === "number" ? metrics.memory_bytes : 0,
      diskBytes:
        typeof metrics.disk_bytes === "number" ? metrics.disk_bytes : 0,
      networkRxBytes:
        typeof metrics.network_rx_bytes === "number"
          ? metrics.network_rx_bytes
          : 0,
      networkTxBytes:
        typeof metrics.network_tx_bytes === "number"
          ? metrics.network_tx_bytes
          : 0,
      uptimeMs: typeof metrics.uptime === "number" ? metrics.uptime : 0,
    },
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchWebsocketCredentials(): Promise<{
  token: string;
  socket: string;
}> {
  const { serverId } = getPterodactylConfig();
  const res = await pteroFetch(
    `/api/client/servers/${encodeURIComponent(serverId)}/websocket`
  );

  if (!res.ok) {
    const msg = await readErrorMessage(
      res,
      `Gagal mendapatkan kredensial WebSocket (HTTP ${res.status}). Pastikan API Key memiliki izin websocket.connect.`
    );
    throw new PterodactylApiError(msg, res.status);
  }

  const json = await res.json();
  const token = json?.data?.token;
  const socket = json?.data?.socket;

  if (typeof token !== "string" || typeof socket !== "string") {
    throw new PterodactylApiError(
      "Respons WebSocket dari Pterodactyl tidak memuat token atau URL socket yang valid.",
      502
    );
  }

  return { token, socket };
}

export async function sendConsoleCommand(command: string): Promise<void> {
  const { serverId } = getPterodactylConfig();
  const res = await pteroFetch(
    `/api/client/servers/${encodeURIComponent(serverId)}/command`,
    {
      method: "POST",
      body: JSON.stringify({ command }),
    }
  );

  if (res.status === 204 || res.ok) {
    return;
  }

  let fallback = `Gagal mengirim command (HTTP ${res.status}).`;
  if (res.status === 401) {
    fallback = "API Key Pterodactyl tidak valid atau telah dicabut (401).";
  } else if (res.status === 403) {
    fallback =
      "API Key tidak memiliki izin control.console untuk mengirim command (403).";
  } else if (res.status === 404) {
    fallback = "Server ID tidak ditemukan di panel Pterodactyl (404).";
  } else if (res.status === 502) {
    fallback =
      "Tidak dapat mengirim command karena server sedang offline atau node Wings tidak merespons (502).";
  }

  const msg = await readErrorMessage(res, fallback);
  throw new PterodactylApiError(msg, res.status);
}
