export type ServerState =
  | "running"
  | "offline"
  | "starting"
  | "stopping"
  | "unknown";

export type LogLevel = "INFO" | "WARN" | "ERROR" | "DEBUG" | "SYSTEM" | "CMD";

export type ApiConnectionStatus =
  | "checking"
  | "connected"
  | "unconfigured"
  | "error";

export type WsConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "token_expired"
  | "error";

export interface ServerLimits {
  memoryMb: number;
  diskMb: number;
  cpuPercent: number;
}

export interface ServerResources {
  state: ServerState;
  cpuAbsolute: number;
  memoryBytes: number;
  diskBytes: number;
  networkRxBytes: number;
  networkTxBytes: number;
  uptimeMs: number;
}

export interface ServerInfoResponse {
  configured: true;
  name: string;
  identifier: string;
  uuid: string;
  ip: string;
  port: number | null;
  node: string;
  limits: ServerLimits;
  resources: ServerResources;
  fetchedAt: string;
}

export interface ConsoleLogEntry {
  id: string;
  timestamp: string | null;
  receivedAt: string;
  level: LogLevel;
  message: string;
  raw: string;
}

export interface CommandApiResponse {
  ok: boolean;
  type: "sent" | "power_notice" | "error";
  command: string;
  message: string;
  status?: number;
}
