import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";

globalThis.__REG_ENV = {
  HOSTINGER_BUILD: "1",
  REGISTRATION_PUBLIC_ORIGINS: "https://register.shlokamyoga.com",
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "cloudflare:workers") {
      return {
        url: "data:text/javascript,export const env=globalThis.__REG_ENV;",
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

const { requestOriginIsTrusted } =
  await import("../lib/request-origin.ts");
const proxyUrl = "http://127.0.0.1:3000/api/register";
const request = (origin) =>
  new Request(proxyUrl, {
    headers: origin ? { origin } : undefined,
  });

assert.equal(
  requestOriginIsTrusted(request("https://register.shlokamyoga.com")),
  true,
);
assert.equal(requestOriginIsTrusted(request("https://evil.example")), false);
assert.equal(
  requestOriginIsTrusted(request("https://register.shlokamyoga.com/path")),
  false,
);
assert.equal(requestOriginIsTrusted(request(null)), false);

globalThis.__REG_ENV.REGISTRATION_PUBLIC_ORIGINS = "";
assert.equal(
  requestOriginIsTrusted(request("https://register.shlokamyoga.com")),
  false,
);
globalThis.__REG_ENV.HOSTINGER_BUILD = "";
assert.equal(
  requestOriginIsTrusted(
    new Request("http://localhost:3000/api/register", {
      headers: { origin: "http://localhost:3000" },
    }),
  ),
  true,
);

console.log("Hostinger registration origin checks passed.");
