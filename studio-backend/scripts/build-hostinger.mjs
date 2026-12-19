import { cp } from "node:fs/promises";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

const nextCli = resolve("node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextCli, "build", "--webpack"], {
  env: { ...process.env, HOSTINGER_BUILD: "1" },
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error("Could not start the Hostinger Next.js build:", error);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  if (code !== 0) {
    process.exitCode = code ?? 1;
    return;
  }

  Promise.all([
    cp("public", ".next/standalone/public", { recursive: true }),
    cp(".next/static", ".next/standalone/.next/static", {
      recursive: true,
    }),
  ]).catch((error) => {
    console.error("Could not prepare standalone assets for Hostinger:", error);
    process.exitCode = 1;
  });
});
