export type ServerState =
  | "running"
  | "offline"
  | "starting"
  | "stopping"
  | "unknown";

export type ApiConnectionStatus =
  | "checking"
  | "connected"
  | "unconfigured"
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

export interface CommandApiResponse {
  ok: boolean;
  type: "sent" | "blocked" | "error";
  command: string;
  message: string;
  status?: number;
}

export interface SentCommandItem {
  id: string;
  command: string;
  time: string;
  status: "sent" | "blocked" | "error";
  message: string;
}
