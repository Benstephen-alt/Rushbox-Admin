import { NextRequest, NextResponse } from "next/server";
import { adminGoogleMapConfig } from "../../../../lib/google-map-config.mjs";
import { adminBackendOrigin } from "../../../../lib/backend-origin.mjs";
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const result = await adminGoogleMapConfig({
      backend: adminBackendOrigin(),
      cookie: request.headers.get("cookie") || "",
    });
    return NextResponse.json(result.body, {
      status: result.status,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "The admin backend connection is not configured. Contact your administrator.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
