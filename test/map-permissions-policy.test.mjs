import test from "node:test";
import assert from "node:assert/strict";
import config from "../next.config.mjs";
test("Admin security headers permit first-party location while retaining camera and framing restrictions", async () => {
  const rules = await config.headers();
  const headers = rules.flatMap((rule) => rule.headers);
  const policy = headers.find((header) => header.key === "Permissions-Policy").value;
  assert.match(policy, /geolocation=\(self\)/);
  assert.doesNotMatch(policy, /geolocation=\(\*\)/);
  assert.match(policy, /camera=\(\)/);
  assert.equal(headers.find((header) => header.key === "X-Frame-Options").value, "DENY");
});
