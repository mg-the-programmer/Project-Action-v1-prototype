import { cpSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, ".next/standalone");
const server = resolve(output, "server.js");
if (!existsSync(server)) {
  throw new Error("Build the frontend first with bun run app:build.");
}
// Next.js intentionally leaves these assets outside its standalone output.
for (const [source, destination] of [["public", "public"], [".next/static", ".next/static"]]) {
  if (existsSync(resolve(root, source))) {
    cpSync(resolve(root, source), resolve(output, destination), { recursive: true });
  }
}
const child = spawn("node", [server], {
  cwd: output,
  env: { ...process.env, PORT: process.env.PORT || "3000", HOSTNAME: process.env.HOSTNAME || "127.0.0.1" },
  stdio: "inherit",
  windowsHide: true,
});
child.on("error", (error) => { console.error(error.message); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => { child.kill(signal); });
}
