import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const environment = { ...process.env };
// Windows Application Control may reject native SWC. Next's packaged WASM
// compiler supports webpack builds without loading native executable modules.
if (process.platform === "win32") {
  environment.NEXT_TEST_WASM = "1";
  environment.NEXT_TEST_WASM_DIR = fileURLToPath(
    new URL("../node_modules/@next/swc-wasm-nodejs/", import.meta.url),
  );
}
const child = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: environment,
    cwd: fileURLToPath(new URL("../", import.meta.url)),
  },
);
child.on("exit", (code) => process.exit(code ?? 1));
