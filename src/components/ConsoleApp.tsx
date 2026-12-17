"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import CommandBar from "@/components/CommandBar";
import DashboardHeader from "@/components/DashboardHeader";
import TerminalConsole from "@/components/TerminalConsole";
import { parseConsoleLine } from "@/lib/logParser";
import type {
  ApiConnectionStatus,
  CommandApiResponse,
  ConsoleLogEntry,
  ServerInfoResponse,
  ServerResources,
  ServerState,
  WsConnectionStatus,
} from "@/lib/types";

const MAX_LOG_LINES = 1000;
const MAX_HISTORY_ITEMS = 40;
const SERVER_POLL_INTERVAL_MS = 15000;

function normalizeWsState(raw: string): ServerState {
  if (
    raw === "running" ||
    raw === "offline" ||
    raw === "starting" ||
    raw === "stopping"
  ) {
    return raw;
  }
  return "unknown";
}

export default function ConsoleApp() {
  const [server, setServer] = useState<ServerInfoResponse | null>(null);
  const [liveResources, setLiveResources] = useState<ServerResources | null>(null);
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>("checking");
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>("disconnected");
  const [apiError, setApiError] = useState<string | null>(null);
  const [logs, setLogs] = useState<ConsoleLogEntry[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const isUnmountedRef = useRef(false);
  const renewingTokenRef = useRef(false);

  const appendLog = useCallback((rawLine: string, forcedLevel?: ConsoleLogEntry["level"]) => {
    const entry = parseConsoleLine(rawLine, forcedLevel);
    setLogs((prev) => {
      const next = [...prev, entry];
      if (next.length > MAX_LOG_LINES) {
        return next.slice(next.length - MAX_LOG_LINES);
      }
      return next;
    });
  }, []);

  // Load saved local command history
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
      // Ignore storage restrictions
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
        // Ignore storage restrictions
      }
      return deduped;
    });
  }, []);

  const fetchServerInfo = useCallback(async () => {
    try {
      const res = await fetch("/api/server", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
        if (data?.configured === false) {
          setApiStatus("unconfigured");
        } else {
          setApiStatus("error");
        }
        setApiError(data?.error ?? `Gagal menghubungi API (HTTP ${res.status}).`);
        return false;
      }

      const info = data as ServerInfoResponse;
      setServer(info);
      setLiveResources((prev) => prev ?? info.resources);
      setApiStatus("connected");
      setApiError(null);
      return true;
    } catch (err) {
      setApiStatus("error");
      setApiError(
        err instanceof Error
          ? `Tidak dapat terhubung ke backend API: ${err.message}`
          : "Tidak dapat terhubung ke backend API."
      );
      return false;
    }
  }, []);

  const fetchWsCreds = useCallback(async (): Promise<{
    token: string;
    socket: string;
    unconfigured?: boolean;
  } | null> => {
    try {
      const res = await fetch("/api/websocket", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
        appendLog(
          data?.error ?? `Gagal mengambil token WebSocket (HTTP ${res.status}).`,
          "ERROR"
        );
        return data?.unconfigured ? { token: "", socket: "", unconfigured: true } : null;
      }

      if (typeof data?.token === "string" && typeof data?.socket === "string") {
        return { token: data.token, socket: data.socket };
      }
      return null;
    } catch (err) {
      appendLog(
        `Gagal meminta kredensial WebSocket: ${
          err instanceof Error ? err.message : "Kesalahan jaringan"
        }`,
        "ERROR"
      );
      return null;
    }
  }, [appendLog]);

  const scheduleReconnect = useCallback(
    (connectFn: () => void) => {
      if (isUnmountedRef.current) return;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      const attempt = reconnectAttemptRef.current;
      const delayMs = Math.min(1500 * Math.pow(1.6, attempt), 20000);
      reconnectAttemptRef.current = Math.min(attempt + 1, 10);

      setWsStatus("reconnecting");
      appendLog(
        `Koneksi WebSocket terputus. Mencoba reconnect otomatis dalam ${Math.round(
          delayMs / 1000
        )} detik...`,
        "SYSTEM"
      );

      reconnectTimerRef.current = setTimeout(() => {
        connectFn();
      }, delayMs);
    },
    [appendLog]
  );

  const connectWebSocket = useCallback(async () => {
    if (isUnmountedRef.current) return;

    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.close();
      } catch {
        // Ignore close error
      }
      wsRef.current = null;
    }

    setWsStatus(reconnectAttemptRef.current > 0 ? "reconnecting" : "connecting");

    const creds = await fetchWsCreds();
    if (isUnmountedRef.current) return;

    if (!creds) {
      setWsStatus("error");
      scheduleReconnect(() => {
        void connectWebSocket();
      });
      return;
    }

    if (creds.unconfigured) {
      setWsStatus("disconnected");
      return;
    }

    let socket: WebSocket;
    try {
      socket = new WebSocket(creds.socket);
    } catch (err) {
      setWsStatus("error");
      appendLog(
        `Gagal membuka WebSocket (${creds.socket}): ${
          err instanceof Error ? err.message : "URL tidak valid"
        }`,
        "ERROR"
      );
      scheduleReconnect(() => {
        void connectWebSocket();
      });
      return;
    }

    wsRef.current = socket;

    socket.onopen = () => {
      if (isUnmountedRef.current) return;
      socket.send(JSON.stringify({ event: "auth", args: [creds.token] }));
    };

    socket.onmessage = async (event) => {
      if (isUnmountedRef.current) return;
      let payload: { event?: string; args?: string[] };
      try {
        payload = JSON.parse(String(event.data));
      } catch {
        return;
      }

      const ev = payload.event;
      const args = Array.isArray(payload.args) ? payload.args : [];

      switch (ev) {
        case "auth success": {
          reconnectAttemptRef.current = 0;
          setWsStatus("connected");
          appendLog("Terhubung ke Pterodactyl Live Console WebSocket.", "SYSTEM");
          socket.send(JSON.stringify({ event: "send logs", args: [null] }));
          socket.send(JSON.stringify({ event: "send stats", args: [null] }));
          break;
        }
        case "console output": {
          if (typeof args[0] === "string") {
            appendLog(args[0]);
          }
          break;
        }
        case "daemon message": {
          if (typeof args[0] === "string") {
            appendLog(args[0], "SYSTEM");
          }
          break;
        }
        case "daemon error": {
          if (typeof args[0] === "string") {
            appendLog(args[0], "ERROR");
          }
          break;
        }
        case "status": {
          if (typeof args[0] === "string") {
            const newState = normalizeWsState(args[0]);
            setLiveResources((prev) =>
              prev
                ? { ...prev, state: newState }
                : {
                    state: newState,
                    cpuAbsolute: 0,
                    memoryBytes: 0,
                    diskBytes: 0,
                    networkRxBytes: 0,
                    networkTxBytes: 0,
                    uptimeMs: 0,
                  }
            );
            appendLog(`Status server: ${newState.toUpperCase()}`, "SYSTEM");
          }
          break;
        }
        case "stats": {
          if (typeof args[0] === "string") {
            try {
              const s = JSON.parse(args[0]);
              setLiveResources({
                state: normalizeWsState(String(s.state ?? "unknown")),
                cpuAbsolute: Number(s.cpu_absolute ?? 0),
                memoryBytes: Number(s.memory_bytes ?? 0),
                diskBytes: Number(s.disk_bytes ?? 0),
                networkRxBytes: Number(s.network?.rx_bytes ?? 0),
                networkTxBytes: Number(s.network?.tx_bytes ?? 0),
                uptimeMs: Number(s.uptime ?? 0),
              });
            } catch {
              // Ignore malformed stats frame
            }
          }
          break;
        }
        case "token expiring":
        case "token expired": {
          if (renewingTokenRef.current) return;
          renewingTokenRef.current = true;
          setWsStatus("token_expired");
          const fresh = await fetchWsCreds();
          renewingTokenRef.current = false;
          if (fresh && fresh.token && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ event: "auth", args: [fresh.token] }));
          } else {
            socket.close();
          }
          break;
        }
        case "jwt error": {
          appendLog(
            `Autentikasi WebSocket ditolak: ${args[0] ?? "token tidak valid"}`,
            "ERROR"
          );
          setWsStatus("error");
          break;
        }
        default:
          break;
      }
    };

    socket.onerror = () => {
      if (isUnmountedRef.current) return;
      setWsStatus("error");
    };

    socket.onclose = () => {
      if (isUnmountedRef.current) return;
      scheduleReconnect(() => {
        void connectWebSocket();
      });
    };
  }, [appendLog, fetchWsCreds, scheduleReconnect]);

  // Initial load & periodic REST polling (server details + fallback metrics)
  useEffect(() => {
    isUnmountedRef.current = false;

    const init = async () => {
      const ok = await fetchServerInfo();
      if (ok) {
        void connectWebSocket();
      }
    };

    void init();

    const pollId = setInterval(() => {
      void fetchServerInfo();
    }, SERVER_POLL_INTERVAL_MS);

    return () => {
      isUnmountedRef.current = true;
      clearInterval(pollId);
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connectWebSocket, fetchServerInfo]);

  const handleSubmitCommand = useCallback(
    async (command: string) => {
      pushCommandHistory(command);
      appendLog(`> ${command}`, "CMD");
      setIsSending(true);

      try {
        const res = await fetch("/api/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ command }),
        });

        const data = (await res.json()) as CommandApiResponse;

        if (data.type === "power_notice") {
          appendLog(data.message, "WARN");
          return;
        }

        if (!res.ok || !data.ok) {
          appendLog(
            data.message || `Command gagal dikirim (HTTP ${res.status}).`,
            "ERROR"
          );
          return;
        }

        if (data.message.includes("Catatan:")) {
          appendLog(data.message, "SYSTEM");
        }
      } catch (err) {
        appendLog(
          `Gagal menghubungi API command: ${
            err instanceof Error ? err.message : "Kesalahan jaringan"
          }`,
          "ERROR"
        );
      } finally {
        setIsSending(false);
      }
    },
    [appendLog, pushCommandHistory]
  );

  const handleCopyLogs = useCallback(async () => {
    if (logs.length === 0) return false;
    const text = logs
      .map((entry) => {
        const time = entry.timestamp ?? entry.receivedAt;
        return `[${time}] [${entry.level}] ${entry.message}`;
      })
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }, [logs]);

  const handleClearLocal = useCallback(() => {
    setLogs([]);
  }, []);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-5 sm:py-5">
      <DashboardHeader
        server={server}
        liveResources={liveResources}
        apiStatus={apiStatus}
        wsStatus={wsStatus}
        apiError={apiError}
      />

      <div className="flex flex-1 flex-col shadow-neon-soft rounded-xl">
        <TerminalConsole
          logs={logs}
          autoScroll={autoScroll}
          onToggleAutoScroll={() => setAutoScroll((prev) => !prev)}
          onClearLocal={handleClearLocal}
          onCopyLogs={handleCopyLogs}
        />
        <CommandBar
          commandHistory={commandHistory}
          isSending={isSending}
          disabled={apiStatus === "unconfigured"}
          onSubmitCommand={handleSubmitCommand}
        />
      </div>
    </main>
  );
}
