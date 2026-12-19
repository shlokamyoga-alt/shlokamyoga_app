import { createHostingerDatabase } from "./hostinger-db";
import { hostingerBucket } from "./hostinger-bucket";

export const env = {
  ...process.env,
  HOSTINGER_RUNTIME: "1",
  DB: createHostingerDatabase(),
  BUCKET: hostingerBucket,
};
