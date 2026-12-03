export async function adminGoogleMapConfig({ backend, cookie = "", fetcher = fetch }) {
  try {
    const session = await fetcher(new URL("/api/admin/session", backend), {
      headers: { cookie },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (session.status === 401)
      return { status: 401, body: { error: "Please sign in to the admin portal." } };
    if (!session.ok)
      return { status: 502, body: { error: "The admin session could not be verified." } };
    const user = await session.json();
    if (!Array.isArray(user.permissions) || !user.permissions.includes("operations"))
      return { status: 403, body: { error: "Live operations permission is required." } };
    const response = await fetcher(new URL("/map-config.js", backend), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error("Configuration unavailable");
    const script = await response.text();
    if (script.length > 262144 || !/^\s*window\.RUSHBOX_MAP_CONFIG\s*=/.test(script))
      throw Error("Invalid configuration");
    const config = JSON.parse(
      script.replace(/^\s*window\.RUSHBOX_MAP_CONFIG\s*=/, "").replace(/;\s*$/, ""),
    );
    const browserKey =
      typeof config.googleBrowserKey === "string" ? config.googleBrowserKey.trim() : "";
    if (!browserKey)
      return {
        status: 503,
        body: {
          error:
            // Staff-facing: no configuration names. Setup steps live in docs/google-maps-setup.md.
            "The live map is unavailable because Google Maps is not set up for this environment. Ask your technical team to enable it.",
        },
      };
    // Return only public browser configuration. Never forward the whole server object.
    return {
      status: 200,
      body: {
        browserKey,
        mapId:
          typeof config.googleMapId === "string" && config.googleMapId
            ? config.googleMapId
            : "DEMO_MAP_ID",
      },
    };
  } catch {
    return {
      status: 502,
      body: {
        error:
          "Google Maps configuration is unavailable. Check the local backend connection and retry.",
      },
    };
  }
}
