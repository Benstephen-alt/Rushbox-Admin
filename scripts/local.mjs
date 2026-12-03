import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
// Load the explicit admin backend before choosing the local HTTPS fallback.
const localEnv = new URL("../.env.local", import.meta.url);
if (existsSync(localEnv)) process.loadEnvFile(fileURLToPath(localEnv));
const environment = { ...process.env };
const ca = new URL("../../data/https/root-ca.pem", import.meta.url);
if (!environment.RUSHBOX_BACKEND_URL && existsSync(ca)) {
  environment.RUSHBOX_BACKEND_URL = "https://localhost:3443";
  environment.NODE_EXTRA_CA_CERTS = fileURLToPath(ca);
}
const child = spawn(
  process.execPath,
  [fileURLToPath(new URL("local-server.mjs", import.meta.url))],
  { stdio: "inherit", env: environment },
);
child.on("exit", (code) => process.exit(code ?? 1));
