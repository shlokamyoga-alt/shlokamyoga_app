import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";

globalThis.__STAFF_ENV = {
  HOSTINGER_RUNTIME: "1",
  HOSTINGER_PUBLIC_ORIGINS:
    "https://studio.shlokamyoga.com,https://www.studio.shlokamyoga.com",
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "cloudflare:workers") {
      return {
        url: "data:text/javascript,export const env=globalThis.__STAFF_ENV;",
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".ts")) {
      return {
        format: "module",
        source: ts.transpileModule(readFileSync(new URL(url), "utf8"), {
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
          },
        }).outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { requestOriginIsTrusted } = await import("../lib/request-origin.ts");
const proxyUrl = "http://127.0.0.1:3000/api/owner-auth";
const request = (origin) =>
  new Request(proxyUrl, {
    headers: origin ? { origin } : undefined,
  });

assert.equal(
  requestOriginIsTrusted(request("https://studio.shlokamyoga.com")),
  true,
);
assert.equal(
  requestOriginIsTrusted(request("https://www.studio.shlokamyoga.com")),
  true,
);
assert.equal(requestOriginIsTrusted(request("https://evil.example")), false);
assert.equal(
  requestOriginIsTrusted(request("https://studio.shlokamyoga.com/path")),
  false,
);
assert.equal(requestOriginIsTrusted(request(null)), false);
assert.equal(requestOriginIsTrusted(request(null), true), true);
assert.equal(requestOriginIsTrusted(request("https://evil.example"), true), false);

globalThis.__STAFF_ENV.HOSTINGER_PUBLIC_ORIGINS = "";
assert.equal(
  requestOriginIsTrusted(request("https://studio.shlokamyoga.com")),
  false,
);
globalThis.__STAFF_ENV.HOSTINGER_RUNTIME = "";
assert.equal(
  requestOriginIsTrusted(
    new Request("http://localhost:3000/api/owner-auth", {
      headers: { origin: "http://localhost:3000" },
    }),
  ),
  true,
);

console.log("Hostinger request-origin checks passed.");
