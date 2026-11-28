import { existsSync } from "node:fs";
import { spawn } from "node:child_process";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const pnpmCmd = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const child = spawn(
  pnpmCmd,
  [
    "--parallel",
    "--filter",
    "@workspace/api-server",
    "--filter",
    "@workspace/agromarket-nigeria",
    "run",
    "dev",
  ],
  {
    stdio: "inherit",
    env: { NODE_ENV: "development", ...process.env },
    shell: process.platform === "win32",
  },
);

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});
