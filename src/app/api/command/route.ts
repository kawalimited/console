import { NextResponse } from "next/server";
import {
  PterodactylApiError,
  PterodactylConfigError,
  sendConsoleCommand,
} from "@/lib/pterodactyl";
import type { CommandApiResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PTERODACTYL_ONLY_POWER_COMMANDS = new Set(["start", "restart", "kill"]);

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

  // IMPORTANT: start, restart, and kill are Pterodactyl power management actions,
  // NOT built-in Minecraft server console commands. Do not pretend they succeeded.
  if (PTERODACTYL_ONLY_POWER_COMMANDS.has(baseCmd)) {
    const explanationMap: Record<string, string> = {
      start:
        "'start' bukan command bawaan Minecraft, melainkan tindakan power management Pterodactyl (POST /api/client/servers/{id}/power dengan signal "start"). Website ini hanya berfungsi sebagai Live Console tanpa kontrol power, jadi server tidak dapat dinyalakan melalui command console.",
      restart:
        "'restart' umumnya merupakan tindakan power management Pterodactyl (signal "restart"), bukan command Minecraft vanilla bawaan. Beberapa server software (seperti Spigot/Paper dengan restart-script) mungkin mendukungnya, tetapi karena tidak semua server mendukungnya dan website ini tidak menggunakan Power API, command ini tidak disimulasikan sebagai berhasil.",
      kill:
        "'kill' bukan command bawaan Minecraft, melainkan sinyal paksa SIGKILL dari power management Pterodactyl (signal "kill"). Website ini tidak menyediakan tindakan power management sehingga command 'kill' tidak dijalankan.",
    };

    return NextResponse.json<CommandApiResponse>(
      {
        ok: false,
        type: "power_notice",
        command: normalized,
        message: explanationMap[baseCmd],
      },
      { status: 422 }
    );
  }

  try {
    await sendConsoleCommand(normalized);

    const stopNote =
      baseCmd === "stop"
        ? " (Catatan: 'stop' dikirim sebagai command bawaan Minecraft untuk mematikan server secara normal, berbeda dari sinyal power management Pterodactyl.)"
        : "";

    return NextResponse.json<CommandApiResponse>(
      {
        ok: true,
        type: "sent",
        command: normalized,
        message: `Command dikirim ke console server Pterodactyl.${stopNote}`,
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
