import type { NextConfig } from "next";
import { resolve } from "node:path";

const nextConfig: NextConfig =
  process.env.HOSTINGER_BUILD === "1"
    ? {
        output: "standalone",
        turbopack: {
          resolveAlias: {
            "cloudflare:workers": "./lib/hostinger-runtime.ts",
          },
        },
        webpack(config) {
          config.resolve.alias = {
            ...config.resolve.alias,
            "cloudflare:workers": resolve(
              process.cwd(),
              "lib/hostinger-runtime.ts",
            ),
          };
          return config;
        },
      }
    : {};

export default nextConfig;
