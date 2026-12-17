"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Pause,
  Play,
  Terminal as TerminalIcon,
  Trash2,
} from "lucide-react";
import type { ConsoleLogEntry, LogLevel } from "@/lib/types";

interface TerminalConsoleProps {
  logs: ConsoleLogEntry[];
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  onClearLocal: () => void;
  onCopyLogs: () => Promise<boolean>;
}

const LEVEL_STYLES: Record<LogLevel, { badge: string; text: string }> = {
  INFO: {
    badge: "bg-sky-950/60 text-sky-300 border-sky-500/30",
    text: "text-zinc-200",
  },
  WARN: {
    badge: "bg-amber-950/60 text-amber-300 border-amber-500/35",
    text: "text-amber-200",
  },
  ERROR: {
    badge: "bg-crimson-950/90 text-red-300 border-crimson-neon/50",
    text: "text-red-300",
  },
  DEBUG: {
    badge: "bg-violet-950/60 text-violet-300 border-violet-500/35",
    text: "text-violet-200/90",
  },
  SYSTEM: {
    badge: "bg-crimson-900/50 text-crimson-glow border-crimson-neon/35",
    text: "text-red-200/90",
  },
  CMD: {
    badge: "bg-emerald-950/60 text-emerald-300 border-emerald-500/35",
    text: "text-emerald-200",
  },
};

const FILTER_OPTIONS: Array<"ALL" | LogLevel> = [
  "ALL",
  "INFO",
  "WARN",
  "ERROR",
  "DEBUG",
];

export default function TerminalConsole({
  logs,
  autoScroll,
  onToggleAutoScroll,
  onClearLocal,
  onCopyLogs,
}: TerminalConsoleProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"ALL" | LogLevel>("ALL");

  const filteredLogs = useMemo(() => {
    if (activeFilter === "ALL") return logs;
    return logs.filter((entry) => entry.level === activeFilter);
  }, [logs, activeFilter]);

  useEffect(() => {
    if (!autoScroll) return;
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [filteredLogs, autoScroll]);

  const handleCopy = async () => {
    const ok = await onCopyLogs();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section className="flex min-h-[380px] flex-1 flex-col overflow-hidden rounded-t-xl terminal-frame">
      {/* Terminal Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-crimson-800/60 bg-obsidian-900/95 px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2">
          <TerminalIcon className="h-4 w-4 text-crimson-neon" />
          <span className="font-mono text-xs font-semibold tracking-wider text-zinc-200">
            LIVE CONSOLE
          </span>
          <span className="rounded bg-crimson-950/90 px-1.5 py-0.5 font-mono text-[10px] text-red-300 border border-crimson-800/60">
            {filteredLogs.length} baris
          </span>
        </div>

        {/* Filter pills */}
        <div className="flex flex-wrap items-center gap-1">
          {FILTER_OPTIONS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setActiveFilter(lvl)}
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium transition ${
                activeFilter === lvl
                  ? "border border-crimson-neon/60 bg-crimson-900/70 text-white shadow-neon-soft"
                  : "border border-transparent text-zinc-500 hover:bg-zinc-900 hover:text-zinc-300"
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>

        {/* Local Console Utilities ONLY (NO Power Controls) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoScroll}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
              autoScroll
                ? "border-crimson-neon/40 bg-crimson-950/70 text-red-200 hover:bg-crimson-900/70"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-crimson-700"
            }`}
            title={autoScroll ? "Pause auto-scroll" : "Resume auto-scroll"}
          >
            {autoScroll ? (
              <>
                <Pause className="h-3 w-3" />
                <span className="hidden sm:inline">Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3 w-3" />
                <span className="hidden sm:inline">Resume</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-crimson-700 hover:text-white"
            title="Salin seluruh log"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="hidden sm:inline text-emerald-300">Disalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span className="hidden sm:inline">Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClearLocal}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-crimson-neon/50 hover:text-red-200"
            title="Bersihkan tampilan console lokal"
          >
            <Trash2 className="h-3 w-3" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Log Stream */}
      <div
        ref={containerRef}
        className="console-scroll flex-1 overflow-y-auto px-3 py-3 font-mono text-[12px] leading-relaxed sm:px-4 sm:text-[13px]"
        style={{ minHeight: "340px", maxHeight: "60vh" }}
      >
        {filteredLogs.length === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center text-zinc-600">
            <TerminalIcon className="mb-2 h-8 w-8 text-crimson-800" />
            <p className="text-xs text-zinc-400">
              {logs.length === 0
                ? "Menunggu output log real-time dari server Pterodactyl..."
                : `Tidak ada log dengan filter ${activeFilter}.`}
            </p>
            <p className="mt-1 max-w-md text-[11px] text-zinc-600">
              Console ini menampilkan output langsung dari WebSocket Wings tanpa data dummy.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredLogs.map((entry) => {
              const style = LEVEL_STYLES[entry.level];
              return (
                <div
                  key={entry.id}
                  className="group flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded px-1.5 py-0.5 transition-colors hover:bg-crimson-950/35 sm:flex-nowrap"
                >
                  <span className="shrink-0 select-none text-[11px] text-zinc-600">
                    {entry.timestamp ?? entry.receivedAt}
                  </span>
                  <span
                    className={`shrink-0 select-none rounded border px-1.5 py-[1px] text-[9px] font-semibold tracking-wider ${style.badge}`}
                  >
                    {entry.level}
                  </span>
                  <span
                    className={`min-w-0 flex-1 whitespace-pre-wrap break-words ${style.text}`}
                  >
                    {entry.message}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
