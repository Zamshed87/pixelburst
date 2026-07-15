function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = Object.freeze({
  mode: (process.env.MODE || "api").toLowerCase(),
  port: positiveInteger(process.env.PORT, 3000),
  redisUrl: process.env.REDIS_URL || "redis://redis:6379",
  awsRegion: process.env.AWS_REGION || "ap-southeast-1",
  s3Bucket: process.env.S3_BUCKET || "",
  appVersion: process.env.APP_VERSION || "local",
  gitSha: process.env.GIT_SHA || "local",
  podName: process.env.POD_NAME || "local",
  nodeName: process.env.NODE_NAME || "local",
  namespace: process.env.POD_NAMESPACE || "local",
  maxUploadBytes: positiveInteger(process.env.MAX_UPLOAD_BYTES, 12 * 1024 * 1024),
  demoJobCount: positiveInteger(process.env.DEMO_JOB_COUNT, 20)
});

export function assertRuntimeConfig() {
  if (!["api", "worker"].includes(config.mode)) {
    throw new Error(`Unsupported MODE: ${config.mode}`);
  }

  if (!config.s3Bucket) {
    throw new Error("S3_BUCKET is required");
  }
}
