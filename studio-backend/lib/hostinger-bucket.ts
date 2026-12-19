import { createReadStream } from "node:fs";
import { mkdir, stat, unlink, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";

type BucketObject = {
  body: ReadableStream<Uint8Array>;
};

function storageRoot(): string {
  return resolve(
    /* turbopackIgnore: true */ process.env.HOSTINGER_UPLOAD_DIR || "storage",
  );
}

function objectPath(key: string): string {
  if (!key || key.includes("\0")) throw new Error("Invalid storage key.");
  const root = storageRoot();
  const target = resolve(root, key);
  const pathFromRoot = relative(root, target);
  if (
    !pathFromRoot ||
    pathFromRoot === ".." ||
    pathFromRoot.startsWith(`..${sep}`) ||
    isAbsolute(pathFromRoot)
  ) {
    throw new Error("Storage key is outside the configured upload directory.");
  }
  return target;
}

export const hostingerBucket = {
  async put(
    key: string,
    value: Uint8Array,
    _options?: { httpMetadata?: { contentType?: string } },
  ): Promise<void> {
    const target = objectPath(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, value);
  },

  async get(key: string): Promise<BucketObject | null> {
    const target = objectPath(key);
    try {
      if (!(await stat(/* turbopackIgnore: true */ target)).isFile()) return null;
      const body = Readable.toWeb(
        createReadStream(/* turbopackIgnore: true */ target),
      ) as ReadableStream<Uint8Array>;
      return { body };
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: string }).code === "ENOENT"
      ) {
        return null;
      }
      throw error;
    }
  },

  async delete(key: string): Promise<void> {
    try {
      await unlink(objectPath(key));
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: string }).code === "ENOENT"
      ) {
        return;
      }
      throw error;
    }
  },
};
