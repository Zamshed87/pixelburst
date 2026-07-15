import { randomUUID } from "node:crypto";
import express from "express";
import multer from "multer";
import { config, assertRuntimeConfig } from "./config.js";
import { createJob, getJob, listJobs } from "./jobs.js";
import { createRedis, redisKeys } from "./redis.js";
import { signedDownloadUrl, uploadObject, verifyBucket } from "./storage.js";
import { clampInteger, outputExtension, safeFilename } from "./utils.js";

assertRuntimeConfig();

const app = express();
const redis = createRedis("api");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxUploadBytes,
    files: 1
  }
});

const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/tiff",
  "image/svg+xml"
]);

const allowedFormats = new Set(["webp", "jpeg", "png", "avif"]);

app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use((request, response, next) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'"
  );
  next();
});
app.use(express.static("public", {
  etag: true,
  maxAge: "5m",
  index: "index.html"
}));

function apiError(response, status, message) {
  return response.status(status).json({ error: message });
}

function publicJob(job) {
  return {
    ...job,
    inputBytes: Number(job.inputBytes || 0),
    outputBytes: Number(job.outputBytes || 0),
    width: Number(job.width || 0),
    quality: Number(job.quality || 0),
    durationMs: Number(job.durationMs || 0)
  };
}

async function jobWithResult(job) {
  const result = publicJob(job);

  if (job.status === "completed" && job.outputKey) {
    result.resultUrl = await signedDownloadUrl(
      job.outputKey,
      `pixelburst-${job.id}.${outputExtension(job.format)}`
    );
  }

  delete result.inputKey;
  delete result.outputKey;
  return result;
}

function demoSvg(index) {
  const hueA = (index * 43) % 360;
  const hueB = (hueA + 110) % 360;
  return Buffer.from(`
    <svg width="4200" height="2800" viewBox="0 0 4200 2800" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stop-color="hsl(${hueA},85%,55%)"/>
          <stop offset="1" stop-color="hsl(${hueB},75%,32%)"/>
        </linearGradient>
        <filter id="noise">
          <feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="3" stitchTiles="stitch"/>
          <feColorMatrix type="saturate" values="0"/>
          <feComponentTransfer><feFuncA type="table" tableValues="0 .18"/></feComponentTransfer>
        </filter>
      </defs>
      <rect width="4200" height="2800" fill="url(#g)"/>
      <rect width="4200" height="2800" filter="url(#noise)" opacity=".35"/>
      <circle cx="${600 + index * 70}" cy="${500 + index * 20}" r="${350 + index * 10}" fill="rgba(255,255,255,.16)"/>
      <text x="220" y="2250" fill="white" font-size="220" font-family="Arial, sans-serif" font-weight="700">
        PIXELBURST ${String(index).padStart(2, "0")}
      </text>
      <text x="230" y="2460" fill="rgba(255,255,255,.78)" font-size="74" font-family="Arial, sans-serif">
        EKS worker autoscaling demonstration
      </text>
    </svg>
  `);
}

app.get("/healthz", (_request, response) => {
  response.json({ status: "healthy" });
});

app.get("/readyz", async (_request, response) => {
  try {
    await redis.ping();
    response.json({ status: "ready" });
  } catch (error) {
    apiError(response, 503, error.message);
  }
});

app.get("/api/status", async (_request, response, next) => {
  try {
    const cutoff = Date.now() - 20_000;
    await redis.zRemRangeByScore(redisKeys.workerHeartbeat, 0, cutoff);

    const [queueDepth, workers, jobIds] = await Promise.all([
      redis.lLen(redisKeys.queue),
      redis.zCard(redisKeys.workerHeartbeat),
      redis.zCard(redisKeys.jobIndex)
    ]);

    response.json({
      application: "PixelBurst",
      status: "healthy",
      queueDepth,
      activeWorkers: workers,
      totalJobs: jobIds,
      version: config.appVersion,
      gitSha: config.gitSha,
      apiPod: config.podName,
      node: config.nodeName,
      namespace: config.namespace,
      checkedAt: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/jobs", async (request, response, next) => {
  try {
    const limit = clampInteger(request.query.limit, 1, 100, 40);
    const jobs = await listJobs(redis, limit);
    response.json(await Promise.all(jobs.map(jobWithResult)));
  } catch (error) {
    next(error);
  }
});

app.get("/api/jobs/:id", async (request, response, next) => {
  try {
    const job = await getJob(redis, request.params.id);
    if (!job) return apiError(response, 404, "Job not found");
    response.json(await jobWithResult(job));
  } catch (error) {
    next(error);
  }
});

app.post("/api/jobs", upload.single("image"), async (request, response, next) => {
  try {
    if (!request.file) return apiError(response, 400, "Select an image");
    if (!allowedTypes.has(request.file.mimetype)) {
      return apiError(response, 415, "Supported formats: JPEG, PNG, WebP, AVIF, TIFF and SVG");
    }

    const format = allowedFormats.has(request.body.format) ? request.body.format : "webp";
    const width = clampInteger(request.body.width, 320, 2400, 1200);
    const quality = clampInteger(request.body.quality, 40, 95, 80);
    const sourceName = safeFilename(request.file.originalname);
    const objectKey = `uploads/${Date.now()}-${randomUUID()}-${sourceName}`;

    await uploadObject({
      key: objectKey,
      body: request.file.buffer,
      contentType: request.file.mimetype,
      metadata: { source: "pixelburst-upload" }
    });

    const job = await createJob(redis, {
      sourceName,
      inputKey: objectKey,
      inputBytes: request.file.size,
      inputType: request.file.mimetype,
      width,
      quality,
      format,
      source: "upload"
    });

    response.status(202).json(publicJob(job));
  } catch (error) {
    next(error);
  }
});

app.post("/api/demo-burst", async (request, response, next) => {
  try {
    const count = clampInteger(request.body?.count, 1, 30, config.demoJobCount);
    const jobs = [];

    for (let index = 1; index <= count; index += 1) {
      const body = demoSvg(index);
      const sourceName = `demo-${String(index).padStart(2, "0")}.svg`;
      const inputKey = `demo/${Date.now()}-${randomUUID()}-${sourceName}`;

      await uploadObject({
        key: inputKey,
        body,
        contentType: "image/svg+xml",
        metadata: { source: "pixelburst-demo" }
      });

      jobs.push(await createJob(redis, {
        sourceName,
        inputKey,
        inputBytes: body.length,
        inputType: "image/svg+xml",
        width: 2400,
        quality: 72,
        format: "avif",
        source: "demo"
      }));
    }

    response.status(202).json({
      queued: jobs.length,
      message: `${jobs.length} CPU-heavy image jobs were queued`
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);

  if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
    return apiError(response, 413, "Image is larger than the 12 MB demo limit");
  }

  return apiError(response, 500, error.message || "Unexpected server error");
});

await redis.connect();
await verifyBucket();

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(`PixelBurst API listening on port ${config.port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down API.`);
  server.close();
  await redis.quit().catch(() => {});
  process.exit(0);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
