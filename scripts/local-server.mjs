import next from "next";
import http from "node:http";
import https from "node:https";
import { fileURLToPath } from "node:url";

const port = Number(process.env.ADMIN_PORT || 3200);
const directory = fileURLToPath(new URL("../", import.meta.url));
const backend = new URL(process.env.RUSHBOX_BACKEND_URL || "http://127.0.0.1:3000");
const application = next({ dev: false, dir: directory, hostname: "127.0.0.1", port });
await application.prepare();
const handler = application.getRequestHandler();
const server = http.createServer((request, response) => handler(request, response));

// Keep local browser WebSockets on the admin origin. TLS validation of the
// upstream connection uses Node's trusted CA store and NODE_EXTRA_CA_CERTS.
server.on("upgrade", (request, client, head) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname !== "/admin-socket.io/") return client.destroy();
  const headers = {};
  for (const name of [
    "connection",
    "upgrade",
    "sec-websocket-key",
    "sec-websocket-version",
    "sec-websocket-protocol",
    "sec-websocket-extensions",
    "origin",
  ]) {
    if (request.headers[name]) headers[name] = request.headers[name];
  }
  const transport = backend.protocol === "https:" ? https : http;
  const upstream = transport.request(new URL(url.pathname + url.search, backend), {
    headers,
  });
  upstream.on("upgrade", (response, socket, upstreamHead) => {
    const responseHeaders = Object.entries(response.headers)
      .map(([name, value]) => `${name}: ${value}`)
      .join("\r\n");
    client.write(`HTTP/1.1 101 Switching Protocols\r\n${responseHeaders}\r\n\r\n`);
    if (upstreamHead.length) client.write(upstreamHead);
    if (head.length) socket.write(head);
    client.pipe(socket);
    socket.pipe(client);
    socket.on("error", () => client.destroy());
    client.on("error", () => socket.destroy());
    client.on("close", () => socket.destroy());
    socket.on("close", () => client.destroy());
  });
  upstream.on("response", (response) => {
    response.resume();
    client.destroy();
  });
  upstream.on("error", () => client.destroy());
  client.on("error", () => upstream.destroy());
  upstream.end();
});
server.listen(port, "127.0.0.1", () =>
  console.log(`RushBox Admin: http://127.0.0.1:${port}`),
);
