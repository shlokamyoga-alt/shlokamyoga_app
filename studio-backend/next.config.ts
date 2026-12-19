import type { NextConfig } from "next";
import { resolve } from "node:path";

type ModuleFactory = {
  hooks: {
    beforeResolve: {
      tap(
        name: string,
        callback: (data: { request: string } | undefined) => void,
      ): void;
    };
  };
};

type WebpackCompiler = {
  hooks: {
    normalModuleFactory: {
      tap(name: string, callback: (factory: ModuleFactory) => void): void;
    };
  };
};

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
          const hostingerRuntime = resolve(
            process.cwd(),
            "lib/hostinger-runtime.ts",
          );
          config.resolve.alias = {
            ...config.resolve.alias,
            "cloudflare:workers": hostingerRuntime,
          };
          config.plugins.push({
            apply(compiler: WebpackCompiler) {
              compiler.hooks.normalModuleFactory.tap(
                "HostingerWorkersRuntimeAlias",
                (factory) => {
                  factory.hooks.beforeResolve.tap(
                    "HostingerWorkersRuntimeAlias",
                    (data) => {
                      if (data && data.request === "cloudflare:workers") {
                        data.request = hostingerRuntime;
                      }
                    },
                  );
                },
              );
            },
          });
          return config;
        },
      }
    : {};

export default nextConfig;
