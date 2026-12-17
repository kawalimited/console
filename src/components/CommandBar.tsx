"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { ChevronDown, ChevronUp, History, Info, Send } from "lucide-react";

interface CommandBarProps {
  commandHistory: string[];
  isSending: boolean;
  disabled: boolean;
  onSubmitCommand: (command: string) => Promise<void>;
}

export default function CommandBar({
  commandHistory,
  isSending,
  disabled,
  onSubmitCommand,
}: CommandBarProps) {
  const [input, setInput] = useState("");
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [showHistory, setShowHistory] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput("");
    setHistoryIndex(-1);
    setShowHistory(false);
    await onSubmitCommand(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (commandHistory.length === 0) return;

    if (e.key === "ArrowUp") {
      e.preventDefault();
      const nextIndex = Math.min(historyIndex + 1, commandHistory.length - 1);
      setHistoryIndex(nextIndex);
      setInput(commandHistory[nextIndex] ?? "");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const nextIndex = historyIndex - 1;
      if (nextIndex < 0) {
        setHistoryIndex(-1);
        setInput("");
      } else {
        setHistoryIndex(nextIndex);
        setInput(commandHistory[nextIndex] ?? "");
      }
    }
  };

  return (
    <div className="rounded-b-xl border border-t-0 border-crimson-neon/25 bg-obsidian-900/95 px-3 py-3 sm:px-4">
      {/* Expandable Command History */}
      {showHistory && (
        <div className="mb-2.5 max-h-40 overflow-y-auto console-scroll rounded-lg border border-crimson-800/50 bg-obsidian-950/95 p-2 animate-fade-in-up">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <History className="h-3.5 w-3.5 text-crimson-neon" />
              Riwayat Command ({commandHistory.length})
            </span>
            <span className="text-[10px] text-zinc-600">Klik untuk memakai ulang</span>
          </div>
          {commandHistory.length === 0 ? (
            <p className="py-2 text-center font-mono text-[11px] text-zinc-600">
              Belum ada command yang dikirim.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {commandHistory.map((cmd, idx) => (
                <button
                  key={`${cmd}-${idx}`}
                  type="button"
                  onClick={() => {
                    setInput(cmd);
                    setShowHistory(false);
                  }}
                  className="max-w-full truncate rounded border border-crimson-800/60 bg-crimson-950/60 px-2 py-1 font-mono text-[11px] text-zinc-200 transition hover:border-crimson-neon/60 hover:bg-crimson-900/60 hover:text-white"
                >
                  {cmd}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Single Command Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowHistory((prev) => !prev)}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-lg border border-crimson-800/60 bg-obsidian-950 px-2.5 text-zinc-400 transition hover:border-crimson-neon/50 hover:text-white"
          title="Tampilkan riwayat command"
          aria-label="Riwayat command"
        >
          <History className="h-4 w-4" />
          {showHistory ? (
            <ChevronDown className="h-3 w-3 hidden sm:block" />
          ) : (
            <ChevronUp className="h-3 w-3 hidden sm:block" />
          )}
        </button>

        <div className="relative flex flex-1 items-center">
          <span className="pointer-events-none absolute left-3 select-none font-mono text-sm font-bold text-crimson-neon">
            &gt;
          </span>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || isSending}
            placeholder="Masukkan command Minecraft (misal: list, say Halo, save-all)..."
            autoComplete="off"
            spellCheck={false}
            className="h-10 w-full rounded-lg border border-crimson-800/70 bg-obsidian-950 pl-7 pr-3 font-mono text-xs text-white placeholder:text-zinc-600 transition focus:border-crimson-neon focus:outline-none focus:ring-1 focus:ring-crimson-neon/50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={disabled || isSending || !input.trim()}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-crimson-neon/70 bg-crimson-800/90 px-4 text-xs font-semibold text-white shadow-neon-red transition hover:bg-crimson-neon hover:text-black disabled:cursor-not-allowed disabled:border-zinc-800 disabled:bg-zinc-900 disabled:text-zinc-600 disabled:shadow-none sm:text-sm"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{isSending ? "..." : "Send"}</span>
        </button>
      </form>

      {/* Honest note regarding Pterodactyl power actions vs Minecraft commands */}
      <div className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-zinc-500">
        <Info className="mt-0.5 h-3 w-3 shrink-0 text-crimson-neon/80" />
        <p>
          Semua interaksi dikirim lewat console Pterodactyl.{" "}
          <span className="font-mono text-zinc-400">stop</span> adalah command
          bawaan Minecraft, sedangkan{" "}
          <span className="font-mono text-zinc-400">start</span>,{" "}
          <span className="font-mono text-zinc-400">restart</span>, dan{" "}
          <span className="font-mono text-zinc-400">kill</span> adalah tindakan
          power management Pterodactyl dan tidak disediakan sebagai tombol di
          website ini.
        </p>
      </div>
    </div>
  );
}
