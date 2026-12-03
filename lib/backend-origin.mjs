export function adminBackendOrigin(environment = process.env) {
  const configured = environment.RUSHBOX_BACKEND_URL?.trim();
  if (environment.VERCEL && !configured)
    throw new Error("RUSHBOX_BACKEND_URL must be configured on Vercel");
  const url = new URL(configured || "http://127.0.0.1:3000");
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    (url.protocol !== "https:" &&
      (url.protocol !== "http:" || !loopback || environment.VERCEL))
  )
    throw new Error(
      "Configure a trusted HTTPS backend origin without credentials or a path",
    );
  return url.origin;
}
