import test from "node:test";
import assert from "node:assert/strict";
import { readAdminResponse } from "../lib/api-response.mjs";

test("admin response parser handles gateway HTML without leaking the page or JSON syntax errors", async () => {
  await assert.rejects(
    readAdminResponse(
      new Response("<!DOCTYPE html><h1>Bad gateway</h1>", { status: 502 }),
    ),
    (error) =>
      error.status === 502 &&
      error.message.includes("connection was interrupted") &&
      !error.message.includes("DOCTYPE"),
  );
});
test("admin response parser preserves successful data and authentication errors", async () => {
  assert.deepEqual(await readAdminResponse(new Response('{"rows":[]}')), { rows: [] });
  await assert.rejects(
    readAdminResponse(
      new Response('{"error":"Sign in to the admin portal."}', { status: 401 }),
    ),
    (error) => error.status === 401 && error.message === "Sign in to the admin portal.",
  );
});
