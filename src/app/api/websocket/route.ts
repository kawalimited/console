import { NextResponse } from "next/server";
import {
  fetchWebsocketCredentials,
  PterodactylApiError,
  PterodactylConfigError,
} from "@/lib/pterodactyl";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const creds = await fetchWebsocketCredentials();
    return NextResponse.json(creds, { status: 200 });
  } catch (error) {
    if (error instanceof PterodactylConfigError) {
      return NextResponse.json(
        { error: error.message, unconfigured: true },
        { status: 503 }
      );
    }

    if (error instanceof PterodactylApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Gagal mengambil token WebSocket: ${error.message}`
            : "Gagal menghubungi endpoint WebSocket Pterodactyl.",
      },
      { status: 502 }
    );
  }
}
