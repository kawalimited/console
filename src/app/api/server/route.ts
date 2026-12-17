import { NextResponse } from "next/server";
import {
  fetchServerOverview,
  PterodactylApiError,
  PterodactylConfigError,
} from "@/lib/pterodactyl";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const data = await fetchServerOverview();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    if (error instanceof PterodactylConfigError) {
      return NextResponse.json(
        { configured: false, error: error.message },
        { status: 503 }
      );
    }

    if (error instanceof PterodactylApiError) {
      return NextResponse.json(
        { configured: true, error: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        configured: true,
        error:
          error instanceof Error
            ? `Koneksi ke Pterodactyl gagal: ${error.message}`
            : "Terjadi kesalahan saat menghubungi API Pterodactyl.",
      },
      { status: 502 }
    );
  }
}
