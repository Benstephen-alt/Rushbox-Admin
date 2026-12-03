import test from "node:test";
import assert from "node:assert/strict";
import { adminGoogleMapConfig } from "../lib/google-map-config.mjs";
const session = (permissions) =>
  new Response(JSON.stringify({ permissions }), {
    headers: { "content-type": "application/json" },
  });
test("Google config requires authenticated operations permission before reading a browser key", async () => {
  for (const [response, status] of [
    [new Response("{}", { status: 401 }), 401],
    [session(["finance"]), 403],
  ]) {
    let calls = 0;
    const result = await adminGoogleMapConfig({
      backend: "https://backend.example",
      fetcher: async () => {
        calls++;
        return response;
      },
    });
    assert.equal(result.status, status);
    assert.equal(calls, 1);
    assert.ok(!("browserKey" in result.body));
  }
});
test("Google config returns only the browser key and map ID without executing server JavaScript", async () => {
  const config = {
    googleBrowserKey: "test-public-browser-key",
    googleMapId: "test-map-id",
    googleServerKey: "never-expose-server-secret",
    extra: "never-expose-server-secret",
  };
  let count = 0;
  const result = await adminGoogleMapConfig({
    backend: "https://backend.example",
    cookie: "fixture-cookie",
    fetcher: async (url, options) => {
      if (++count === 1) {
        assert.equal(new URL(url).pathname, "/api/admin/session");
        assert.equal(options.headers.cookie, "fixture-cookie");
        return session(["operations"]);
      }
      assert.equal(new URL(url).pathname, "/map-config.js");
      return new Response("window.RUSHBOX_MAP_CONFIG=" + JSON.stringify(config) + ";");
    },
  });
  assert.deepEqual(result, {
    status: 200,
    body: { browserKey: "test-public-browser-key", mapId: "test-map-id" },
  });
  assert.ok(!JSON.stringify(result).includes("never-expose"));
});
test("Missing keys, malformed config and backend failures have safe actionable errors", async () => {
  for (const [text, status] of [
    ["window.RUSHBOX_MAP_CONFIG={};", 503],
    ['window.RUSHBOX_MAP_CONFIG={};throw new Error("not executed")', 502],
    ["<html>gateway error</html>", 502],
  ]) {
    let calls = 0;
    const result = await adminGoogleMapConfig({
      backend: "https://backend.example",
      fetcher: async () => (++calls === 1 ? session(["operations"]) : new Response(text)),
    });
    assert.equal(result.status, status);
    assert.ok(result.body.error);
    assert.ok(!JSON.stringify(result).includes("<html>"));
  }
});
