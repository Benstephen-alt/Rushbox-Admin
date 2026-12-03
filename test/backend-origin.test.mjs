import test from "node:test";
import assert from "node:assert/strict";
import { adminBackendOrigin } from "../lib/backend-origin.mjs";

test("Vercel requires an explicit trusted backend; local development keeps loopback", () => {
  assert.equal(adminBackendOrigin({}), "http://127.0.0.1:3000");
  assert.throws(() => adminBackendOrigin({ VERCEL: "1" }), /must be configured/);
  assert.equal(
    adminBackendOrigin({
      VERCEL: "1",
      RUSHBOX_BACKEND_URL: "https://rushbox-production.up.railway.app/",
    }),
    "https://rushbox-production.up.railway.app",
  );
  for (const url of [
    "http://127.0.0.1:3000",
    "http://remote.example",
    "https://user:secret@example.com",
    "https://example.com/api",
    "https://example.com?token=example",
    "file:///etc/config",
  ]) {
    assert.throws(() => adminBackendOrigin({ VERCEL: "1", RUSHBOX_BACKEND_URL: url }));
  }
});
