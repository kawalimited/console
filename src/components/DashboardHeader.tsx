"use client";

import { useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Cpu,
  HardDrive,
  MemoryStick,
  Radio,
  Server,
  ShieldAlert,
  Wifi,
} from "lucide-react";
import { formatBytes, formatUptime } from "@/lib/logParser";
import type {
  ApiConnectionStatus,
  ServerInfoResponse,
  ServerResources,
  ServerState,
  WsConnectionStatus,
} from "@/lib/types";

interface DashboardHeaderProps {
  server: ServerInfoResponse | null;
  liveResources: ServerResources | null;
  apiStatus: ApiConnectionStatus;
  wsStatus: WsConnectionStatus;
  apiError: string | null;
}

const STATE_STYLE: Record<
  ServerState,
  { label: string; dot: string; badge: string }
> = {
  running: {
    label: "ONLINE",
    dot: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]",
    badge: "border-emerald-500/35 bg-emerald-950/40 text-emerald-300",
  },
  offline: {
    label: "OFFLINE",
    dot: "bg-crimson-neon shadow-neon-dot",
    badge: "border-crimson-neon/40 bg-crimson-950/70 text-red-300",
  },
  starting: {
    label: "STARTING",
    dot: "bg-amber-400 animate-pulse-glow shadow-[0_0_8px_rgba(251,191,36,0.8)]",
    badge: "border-amber-500/35 bg-amber-950/40 text-amber-300",
  },
  stopping: {
    label: "STOPPING",
    dot: "bg-orange-400 animate-pulse-glow shadow-[0_0_8px_rgba(251,146,60,0.8)]",
    badge: "border-orange-500/35 bg-orange-950/40 text-orange-300",
  },
  unknown: {
    label: "UNKNOWN",
    dot: "bg-zinc-500",
    badge: "border-zinc-700/60 bg-zinc-900/60 text-zinc-400",
  },
};

function getApiBadge(status: ApiConnectionStatus) {
  switch (status) {
    case "connected":
      return {
        label: "API CONNECTED",
        color: "text-emerald-300 border-emerald-500/30 bg-emerald-950/30",
        dot: "bg-emerald-400",
      };
    case "checking":
      return {
        label: "API CHECKING",
        color: "text-amber-300 border-amber-500/30 bg-amber-950/30",
        dot: "bg-amber-400 animate-pulse",
      };
    case "unconfigured":
      return {
        label: "API BELUM DIATUR",
        color: "text-red-300 border-crimson-neon/40 bg-crimson-950/50",
        dot: "bg-crimson-neon",
      };
    case "error":
    default:
      return {
        label: "API ERROR",
        color: "text-red-300 border-crimson-neon/45 bg-crimson-950/60",
        dot: "bg-crimson-neon",
      };
  }
}

function getWsBadge(status: WsConnectionStatus) {
  switch (status) {
    case "connected":
      return {
        label: "WS LIVE",
        color: "text-emerald-300 border-emerald-500/30 bg-emerald-950/30",
        dot: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]",
      };
    case "connecting":
      return {
        label: "WS CONNECTING",
        color: "text-amber-300 border-amber-500/30 bg-amber-950/30",
        dot: "bg-amber-400 animate-pulse",
      };
    case "reconnecting":
      return {
        label: "WS RECONNECTING",
        color: "text-orange-300 border-orange-500/35 bg-orange-950/35",
        dot: "bg-orange-400 animate-pulse",
      };
    case "token_expired":
      return {
        label: "WS RENEW TOKEN",
        color: "text-amber-300 border-amber-500/35 bg-amber-950/35",
        dot: "bg-amber-400 animate-pulse",
      };
    case "error":
      return {
        label: "WS ERROR",
        color: "text-red-300 border-crimson-neon/45 bg-crimson-950/60",
        dot: "bg-crimson-neon",
      };
    case "disconnected":
    default:
      return {
        label: "WS DISCONNECTED",
        color: "text-zinc-400 border-zinc-700/60 bg-zinc-900/60",
        dot: "bg-zinc-500",
      };
  }
}

function clampPct(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, 100);
}

export default function DashboardHeader({
  server,
  liveResources,
  apiStatus,
  wsStatus,
  apiError,
}: DashboardHeaderProps) {
  const [copiedIp, setCopiedIp] = useState(false);

  const resources = liveResources ?? server?.resources ?? null;
  const currentState: ServerState = resources?.state ?? "unknown";
  const stateInfo = STATE_STYLE[currentState];
  const apiBadge = getApiBadge(apiStatus);
  const wsBadge = getWsBadge(wsStatus);

  const address =
    server && server.ip !== "-"
      ? server.port
        ? `${server.ip}:${server.port}`
        : server.ip
      : "-";

  const cpuValue = resources?.cpuAbsolute ?? 0;
  const cpuLimit = server?.limits.cpuPercent ?? 0;
  const cpuPct = cpuLimit > 0 ? clampPct((cpuValue / cpuLimit) * 100) : clampPct(cpuValue);

  const memBytes = resources?.memoryBytes ?? 0;
  const memLimitBytes = (server?.limits.memoryMb ?? 0) * 1024 * 1024;
  const memPct = memLimitBytes > 0 ? clampPct((memBytes / memLimitBytes) * 100) : 0;

  const diskBytes = resources?.diskBytes ?? 0;
  const diskLimitBytes = (server?.limits.diskMb ?? 0) * 1024 * 1024;
  const diskPct =
    diskLimitBytes > 0 ? clampPct((diskBytes / diskLimitBytes) * 100) : 0;

  const handleCopyAddress = async () => {
    if (address === "-") return;
    try {
      await navigator.clipboard.writeText(address);
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 1800);
    } catch {
      // Clipboard blocked on insecure context
    }
  };

  return (
    <header className="space-y-3">
      {/* Top Identity & Connection Bar (Read-only, ZERO power controls) */}
      <div className="neon-card rounded-xl px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-crimson-neon/40 bg-crimson-950/80 text-crimson-neon shadow-neon-soft">
              <Server className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
                  {server?.name ?? "Minecraft Live Console"}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wider ${stateInfo.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${stateInfo.dot}`} />
                  {stateInfo.label}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-mono text-zinc-200">
                  <Activity className="h-3.5 w-3.5 text-crimson-neon" />
                  <span>{address}</span>
                  {address !== "-" && (
                    <button
                      type="button"
                      onClick={handleCopyAddress}
                      className="rounded p-0.5 text-zinc-500 transition hover:bg-crimson-900/50 hover:text-white"
                      title="Salin IP & Port"
                      aria-label="Salin IP dan Port server"
                    >
                      {copiedIp ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </span>
                {server?.node && server.node !== "-" && (
                  <span className="text-zinc-500">Node: {server.node}</span>
                )}
                {resources && resources.uptimeMs > 0 && currentState === "running" && (
                  <span className="text-zinc-500">
                    Uptime: {formatUptime(resources.uptimeMs)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium tracking-wide ${apiBadge.color}`}
            >
              <Radio className="h-3 w-3" />
              <span className={`h-1.5 w-1.5 rounded-full ${apiBadge.dot}`} />
              {apiBadge.label}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium tracking-wide ${wsBadge.color}`}
            >
              <Wifi className="h-3 w-3" />
              <span className={`h-1.5 w-1.5 rounded-full ${wsBadge.dot}`} />
              {wsBadge.label}
            </span>
          </div>
        </div>

        {apiError && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-crimson-neon/45 bg-crimson-950/70 px-3 py-2 text-xs text-red-200 animate-fade-in-up">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-crimson-neon" />
            <p className="leading-relaxed">{apiError}</p>
          </div>
        )}
      </div>

      {/* Monitoring Metrics Row (Read-Only) */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {/* CPU */}
        <div className="neon-card rounded-xl px-4 py-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Cpu className="h-3.5 w-3.5 text-crimson-neon" />
              CPU Usage
            </span>
            <span className="font-mono text-[11px] text-zinc-500">
              Limit {cpuLimit > 0 ? `${cpuLimit}%` : "∞"}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-lg font-semibold text-white">
              {resources ? `${cpuValue.toFixed(1)}%` : "-"}
            </span>
            <span className="font-mono text-[11px] text-zinc-500">
              {resources ? `${cpuPct.toFixed(0)}%` : ""}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-crimson-700 via-crimson-neon to-crimson-glow transition-all duration-500"
              style={{ width: `${resources ? cpuPct : 0}%` }}
            />
          </div>
        </div>

        {/* RAM */}
        <div className="neon-card rounded-xl px-4 py-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MemoryStick className="h-3.5 w-3.5 text-crimson-neon" />
              RAM Usage
            </span>
            <span className="font-mono text-[11px] text-zinc-500">
              Limit {memLimitBytes > 0 ? formatBytes(memLimitBytes) : "∞"}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-lg font-semibold text-white">
              {resources ? formatBytes(memBytes) : "-"}
            </span>
            <span className="font-mono text-[11px] text-zinc-500">
              {resources && memLimitBytes > 0 ? `${memPct.toFixed(0)}%` : ""}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-crimson-700 via-crimson-neon to-crimson-glow transition-all duration-500"
              style={{ width: `${resources ? memPct : 0}%` }}
            />
          </div>
        </div>

        {/* Disk */}
        <div className="neon-card rounded-xl px-4 py-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <HardDrive className="h-3.5 w-3.5 text-crimson-neon" />
              Disk Usage
            </span>
            <span className="font-mono text-[11px] text-zinc-500">
              Limit {diskLimitBytes > 0 ? formatBytes(diskLimitBytes) : "∞"}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-lg font-semibold text-white">
              {resources ? formatBytes(diskBytes) : "-"}
            </span>
            <span className="font-mono text-[11px] text-zinc-500">
              {resources && diskLimitBytes > 0 ? `${diskPct.toFixed(0)}%` : ""}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-crimson-700 via-crimson-neon to-crimson-glow transition-all duration-500"
              style={{ width: `${resources ? diskPct : 0}%` }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
