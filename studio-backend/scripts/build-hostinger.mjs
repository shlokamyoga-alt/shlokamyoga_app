import { spawn } from "node:child_process";
import { resolve } from "node:path";

const nextCli = resolve("node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextCli, "build"], {
  env: { ...process.env, HOSTINGER_BUILD: "1" },
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error("Could not start the Hostinger Next.js build:", error);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
