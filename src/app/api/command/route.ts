import { NextResponse } from "next/server";
import {
  PterodactylApiError,
  PterodactylConfigError,
  sendConsoleCommand,
} from "@/lib/pterodactyl";
import type { CommandApiResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BLOCKED_POWER_COMMANDS = new Set(["start", "stop", "restart", "kill"]);

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<CommandApiResponse>(
      {
        ok: false,
        type: "error",
        command: "",
        message: "Payload JSON tidak valid.",
      },
      { status: 400 }
    );
  }

  const rawCommand =
    body && typeof body === "object" && "command" in body
      ? String((body as { command?: unknown }).command ?? "")
      : "";

  const command = rawCommand.trim();
  if (!command) {
    return NextResponse.json<CommandApiResponse>(
      {
        ok: false,
        type: "error",
        command: "",
        message: "Command tidak boleh kosong.",
      },
      { status: 400 }
    );
  }

  if (command.length > 512) {
    return NextResponse.json<CommandApiResponse>(
      {
        ok: false,
        type: "error",
        command,
        message: "Command terlalu panjang (maksimal 512 karakter).",
      },
      { status: 400 }
    );
  }

  const normalized = command.replace(/^\/+/, "").trim();
  const baseCmd = normalized.split(/\s+/)[0]?.toLowerCase() ?? "";

  if (BLOCKED_POWER_COMMANDS.has(baseCmd)) {
    return NextResponse.json<CommandApiResponse>(
      {
        ok: false,
        type: "blocked",
        command: normalized,
        message: `Command '${baseCmd}' dinonaktifkan di website ini. Website hanya digunakan untuk mengirim command in-game Minecraft (seperti list, say, whitelist, op, gamemode, time, weather, save-all).`,
      },
      { status: 403 }
    );
  }

  try {
    await sendConsoleCommand(normalized);

    return NextResponse.json<CommandApiResponse>(
      {
        ok: true,
        type: "sent",
        command: normalized,
        message: "Command berhasil dikirim ke server Minecraft.",
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof PterodactylConfigError) {
      return NextResponse.json<CommandApiResponse>(
        {
          ok: false,
          type: "error",
          command: normalized,
          message: error.message,
          status: 503,
        },
        { status: 503 }
      );
    }

    if (error instanceof PterodactylApiError) {
      return NextResponse.json<CommandApiResponse>(
        {
          ok: false,
          type: "error",
          command: normalized,
          message: error.message,
          status: error.status,
        },
        { status: error.status }
      );
    }

    return NextResponse.json<CommandApiResponse>(
      {
        ok: false,
        type: "error",
        command: normalized,
        message:
          error instanceof Error
            ? `Gagal mengirim command ke Pterodactyl: ${error.message}`
            : "Terjadi kesalahan saat mengirim command.",
        status: 502,
      },
      { status: 502 }
    );
  }
}
