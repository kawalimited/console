"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Trash2, XCircle } from "lucide-react";
import CommandBar from "@/components/CommandBar";
import DashboardHeader from "@/components/DashboardHeader";
import { formatCurrentTime } from "@/lib/logParser";
import type {
  ApiConnectionStatus,
  CommandApiResponse,
  SentCommandItem,
  ServerInfoResponse,
} from "@/lib/types";

const MAX_HISTORY_ITEMS = 40;
const MAX_SENT_RESULTS = 30;
const SERVER_POLL_INTERVAL_MS = 10000;

export default function ConsoleApp() {
  const [server, setServer] = useState<ServerInfoResponse | null>(null);
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>("checking");
  const [apiError, setApiError] = useState<string | null>(null);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [sentResults, setSentResults] = useState<SentCommandItem[]>([]);
  const [isSending, setIsSending] = useState(false);

  // Load local command history
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("mc_console_history");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCommandHistory(parsed.filter((item) => typeof item === "string"));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const pushCommandHistory = useCallback((cmd: string) => {
    setCommandHistory((prev) => {
      const deduped = [cmd, ...prev.filter((item) => item !== cmd)].slice(
        0,
        MAX_HISTORY_ITEMS
      );
      try {
        window.localStorage.setItem("mc_console_history", JSON.stringify(deduped));
      } catch {
        // Ignore storage errors
      }
      return deduped;
    });
  }, []);

  const fetchServerInfo = useCallback(async () => {
    try {
      const res = await fetch("/api/server", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
        setApiStatus(data?.configured === false ? "unconfigured" : "error");
        setApiError(data?.error ?? `Gagal menghubungi API (HTTP ${res.status}).`);
        return;
      }

      setServer(data as ServerInfoResponse);
      setApiStatus("connected");
      setApiError(null);
    } catch (err) {
      setApiStatus("error");
      setApiError(
        err instanceof Error
          ? `Tidak dapat terhubung ke backend API: ${err.message}`
          : "Tidak dapat terhubung ke backend API."
      );
    }
  }, []);

  useEffect(() => {
    void fetchServerInfo();
    const pollId = setInterval(() => {
      void fetchServerInfo();
    }, SERVER_POLL_INTERVAL_MS);

    return () => clearInterval(pollId);
  }, [fetchServerInfo]);

  const handleSubmitCommand = useCallback(
    async (command: string) => {
      pushCommandHistory(command);
      setIsSending(true);

      try {
        const res = await fetch("/api/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ command }),
        });

        const data = (await res.json()) as CommandApiResponse;

        const status: SentCommandItem["status"] =
          data.type === "blocked"
            ? "blocked"
            : res.ok && data.ok
            ? "sent"
            : "error";

        const item: SentCommandItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          command,
          time: formatCurrentTime(),
          status,
          message:
            data.message ||
            (status === "sent"
              ? "Command berhasil dikirim."
              : `Command gagal dikirim (HTTP ${res.status}).`),
        };

        setSentResults((prev) => [item, ...prev].slice(0, MAX_SENT_RESULTS));
      } catch (err) {
        const item: SentCommandItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          command,
          time: formatCurrentTime(),
          status: "error",
          message: `Gagal menghubungi API command: ${
            err instanceof Error ? err.message : "Kesalahan jaringan"
          }`,
        };
        setSentResults((prev) => [item, ...prev].slice(0, MAX_SENT_RESULTS));
      } finally {
        setIsSending(false);
      }
    },
    [pushCommandHistory]
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-3 px-3 py-4 sm:px-5 sm:py-6">
      <DashboardHeader
        server={server}
        apiStatus={apiStatus}
        apiError={apiError}
      />

      <CommandBar
        commandHistory={commandHistory}
        isSending={isSending}
        disabled={apiStatus === "unconfigured"}
        onSubmitCommand={handleSubmitCommand}
      />

      {/* Status Command yang Terkirim (bukan live log server) */}
      <section className="neon-card rounded-xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Status Command Terakhir
          </h3>
          {sentResults.length > 0 && (
            <button
              type="button"
              onClick={() => setSentResults([])}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-obsidian-950 px-2 py-1 text-[11px] text-zinc-400 transition hover:border-crimson-neon/50 hover:text-red-200"
            >
              <Trash2 className="h-3 w-3" />
              Bersihkan
            </button>
          )}
        </div>

        {sentResults.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">
            Belum ada command yang dikirim. Ketik command di atas untuk langsung mengirim ke server Minecraft.
          </p>
        ) : (
          <div className="space-y-2">
            {sentResults.map((item) => {
              const styles =
                item.status === "sent"
                  ? {
                      border: "border-emerald-500/30 bg-emerald-950/20",
                      icon: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />,
                      text: "text-emerald-200",
                    }
                  : item.status === "blocked"
                  ? {
                      border: "border-amber-500/35 bg-amber-950/20",
                      icon: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />,
                      text: "text-amber-200",
                    }
                  : {
                      border: "border-crimson-neon/40 bg-crimson-950/40",
                      icon: <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-crimson-neon" />,
                      text: "text-red-200",
                    };

              return (
                <div
                  key={item.id}
                  className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 animate-fade-in-up ${styles.border}`}
                >
                  {styles.icon}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code className="break-all font-mono text-xs font-semibold text-white">
                        &gt; {item.command}
                      </code>
                      <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                        {item.time}
                      </span>
                    </div>
                    <p className={`mt-1 text-[11px] leading-snug ${styles.text}`}>
                      {item.message}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
