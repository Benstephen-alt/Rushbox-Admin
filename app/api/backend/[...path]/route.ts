import { NextRequest } from "next/server";
import { adminBackendOrigin } from "../../../../lib/backend-origin.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (path.some((segment) => !/^[A-Za-z0-9_-]+$/.test(segment)))
    return new Response("Invalid path", { status: 400 });
  const headers = new Headers();
  for (const name of ["cookie", "content-type", "x-csrf-token", "origin", "user-agent"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const url = new URL(
      `/api/admin/${path.join("/")}${request.nextUrl.search}`,
      adminBackendOrigin(),
    );
    const response = await fetch(url, {
      method: request.method,
      headers,
      body: request.method === "POST" ? await request.text() : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    const output = new Headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["content-type", "set-cookie", "content-security-policy"]) {
      const value = response.headers.get(name);
      if (value) output.set(name, value);
    }
    return new Response(response.body, { status: response.status, headers: output });
  } catch {
    return Response.json(
      { error: "The RushBox backend is unavailable. Check the backend URL and server." },
      {
        status: 502,
        headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
      },
    );
  }
}
export const GET = proxy;
export const POST = proxy;
