import type { ConsoleLogEntry, LogLevel } from "@/lib/types";

const ANSI_REGEX = /\x1B\[[0-9;]*[A-Za-z]/g;

// Matches common Minecraft formats: [12:34:56] [Server thread/INFO]: ...
const MC_TIMESTAMP_REGEX = /^\[(\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?)\]\s*/;
const ISO_TIMESTAMP_REGEX = /^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2})\s*/;

let logSeq = 0;

export function stripAnsi(text: string): string {
  return text.replace(ANSI_REGEX, "");
}

export function detectLogLevel(cleanLine: string): LogLevel {
  const upper = cleanLine.toUpperCase();

  if (
    /\b(ERROR|FATAL|SEVERE|EXCEPTION|CRASH)\b/.test(upper) ||
    /\/[E]RROR\]/.test(upper)
  ) {
    return "ERROR";
  }

  if (/\b(WARN|WARNING)\b/.test(upper) || /\/WARN\]/.test(upper)) {
    return "WARN";
  }

  if (/\b(DEBUG|TRACE)\b/.test(upper) || /\/DEBUG\]/.test(upper)) {
    return "DEBUG";
  }

  return "INFO";
}

export function formatCurrentTime(): string {
  const now = new Date();
  return now.toLocaleTimeString("id-ID", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function parseConsoleLine(
  rawLine: string,
  forcedLevel?: LogLevel
): ConsoleLogEntry {
  const clean = stripAnsi(rawLine).replace(/\r$/, "");
  let timestamp: string | null = null;
  let message = clean;

  const mcMatch = clean.match(MC_TIMESTAMP_REGEX);
  if (mcMatch) {
    timestamp = mcMatch[1];
    message = clean.slice(mcMatch[0].length);
  } else {
    const isoMatch = clean.match(ISO_TIMESTAMP_REGEX);
    if (isoMatch) {
      timestamp = isoMatch[1];
      message = clean.slice(isoMatch[0].length);
    }
  }

  const level = forcedLevel ?? detectLogLevel(clean);
  logSeq += 1;

  return {
    id: `${Date.now()}-${logSeq}`,
    timestamp,
    receivedAt: formatCurrentTime(),
    level,
    message,
    raw: clean,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatUptime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0m";
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);

  if (days > 0) return `${days}h ${hours}j ${mins}m`;
  if (hours > 0) return `${hours}j ${mins}m`;
  return `${mins}m`;
}
