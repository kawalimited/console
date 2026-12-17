"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { ChevronDown, ChevronUp, History, Send, Terminal } from "lucide-react";

interface CommandBarProps {
  commandHistory: string[];
  isSending: boolean;
  disabled: boolean;
  onSubmitCommand: (command: string) => Promise<void>;
}

const QUICK_EXAMPLES = [
  "list",
  "save-all",
  "time set day",
  "weather clear",
  "say Halo semuanya!",
];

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
    <section className="terminal-frame rounded-xl p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-crimson-neon" />
          <h2 className="font-mono text-xs font-semibold tracking-wider text-zinc-200 sm:text-sm">
            MINECRAFT COMMAND CONSOLE
          </h2>
        </div>
        <span className="rounded border border-crimson-800/60 bg-crimson-950/70 px-2 py-0.5 font-mono text-[10px] text-red-300">
          Direct API
        </span>
      </div>

      {/* Expandable Command History */}
      {showHistory && (
        <div className="mb-3 max-h-40 overflow-y-auto console-scroll rounded-lg border border-crimson-800/50 bg-obsidian-950/95 p-2.5 animate-fade-in-up">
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
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-crimson-800/60 bg-obsidian-950 px-3 text-zinc-400 transition hover:border-crimson-neon/50 hover:text-white"
          title="Tampilkan riwayat command"
          aria-label="Riwayat command"
        >
          <History className="h-4 w-4" />
          {showHistory ? (
            <ChevronDown className="hidden h-3 w-3 sm:block" />
          ) : (
            <ChevronUp className="hidden h-3 w-3 sm:block" />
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
            placeholder="Ketik command Minecraft (misal: whitelist add NamaPlayer)..."
            autoComplete="off"
            spellCheck={false}
            className="h-11 w-full rounded-lg border border-crimson-800/70 bg-obsidian-950 pl-7 pr-3 font-mono text-xs text-white placeholder:text-zinc-600 transition focus:border-crimson-neon focus:outline-none focus:ring-1 focus:ring-crimson-neon/50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={disabled || isSending || !input.trim()}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-crimson-neon/70 bg-crimson-800/90 px-4 text-xs font-semibold text-white shadow-neon-red transition hover:bg-crimson-neon hover:text-black disabled:cursor-not-allowed disabled:border-zinc-800 disabled:bg-zinc-900 disabled:text-zinc-600 disabled:shadow-none sm:text-sm"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{isSending ? "..." : "Send"}</span>
        </button>
      </form>

      {/* Subtle quick-fill example chips (fills input, does not auto-send) */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] text-zinc-500">Contoh:</span>
        {QUICK_EXAMPLES.map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => setInput(cmd)}
            className="rounded-md border border-zinc-800 bg-obsidian-950 px-2 py-0.5 font-mono text-[11px] text-zinc-400 transition hover:border-crimson-700/70 hover:text-white"
          >
            {cmd}
          </button>
        ))}
      </div>
    </section>
  );
}
