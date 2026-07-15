import os from "node:os";
import sharp from "sharp";
import { config, assertRuntimeConfig } from "./config.js";
import { getJob, updateJob } from "./jobs.js";
import { createRedis, redisKeys } from "./redis.js";
import { downloadObject, uploadObject, verifyBucket } from "./storage.js";
import { outputExtension, safeFilename } from "./utils.js";

assertRuntimeConfig();

const redis = createRedis("worker");
let stopping = false;
const workerId = config.podName || os.hostname();

function outputMime(format) {
  if (format === "jpeg") return "image/jpeg";
  return `image/${format}`;
}

async function heartbeat() {
  await redis.zAdd(redisKeys.workerHeartbeat, [{
    score: Date.now(),
    value: workerId
  }]);
}

async function processJob(id) {
  const job = await getJob(redis, id);
  if (!job || job.status !== "queued") return;

  const started = Date.now();
  await updateJob(redis, id, {
    status: "processing",
    startedAt: new Date().toISOString(),
    workerPod: workerId,
    error: ""
  });

  try {
    const input = await downloadObject(job.inputKey);

    let image = sharp(input, {
      failOn: "none",
      limitInputPixels: 80_000_000
    })
      .rotate()
      .resize({
        width: Number(job.width),
        withoutEnlargement: true,
        fit: "inside"
      })
      .sharpen({ sigma: 1.1 })
      .modulate({ saturation: 1.06 });

    switch (job.format) {
      case "jpeg":
        image = image.jpeg({ quality: Number(job.quality), mozjpeg: true });
        break;
      case "png":
        image = image.png({ compressionLevel: 9, adaptiveFiltering: true });
        break;
      case "avif":
        image = image.avif({ quality: Number(job.quality), effort: 5 });
        break;
      default:
        image = image.webp({ quality: Number(job.quality), effort: 5 });
        break;
    }

    const output = await image.toBuffer();
    const extension = outputExtension(job.format);
    const outputKey = `processed/${id}-${safeFilename(job.sourceName)}.${extension}`;

    await uploadObject({
      key: outputKey,
      body: output,
      contentType: outputMime(job.format),
      metadata: {
        jobid: id,
        source: "pixelburst-worker"
      }
    });

    await updateJob(redis, id, {
      status: "completed",
      outputKey,
      outputBytes: String(output.length),
      durationMs: String(Date.now() - started),
      finishedAt: new Date().toISOString()
    });

    console.log(JSON.stringify({
      event: "job_completed",
      id,
      inputBytes: Number(job.inputBytes),
      outputBytes: output.length,
      durationMs: Date.now() - started,
      worker: workerId
    }));
  } catch (error) {
    await updateJob(redis, id, {
      status: "failed",
      error: String(error.message || error).slice(0, 500),
      durationMs: String(Date.now() - started),
      finishedAt: new Date().toISOString()
    });

    console.error(JSON.stringify({
      event: "job_failed",
      id,
      error: error.message,
      worker: workerId
    }));
  }
}

await redis.connect();
await verifyBucket();
await heartbeat();

const heartbeatTimer = setInterval(() => {
  heartbeat().catch((error) => console.error("heartbeat failed", error.message));
}, 5000);

console.log(`PixelBurst worker ${workerId} is ready`);

while (!stopping) {
  try {
    const item = await redis.brPop(redisKeys.queue, 5);
    if (item?.element) {
      await processJob(item.element);
      await heartbeat();
    }
  } catch (error) {
    if (!stopping) {
      console.error("worker loop error", error);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}

clearInterval(heartbeatTimer);
await redis.zRem(redisKeys.workerHeartbeat, workerId).catch(() => {});
await redis.quit().catch(() => {});

function stop(signal) {
  console.log(`${signal} received. Worker will stop after its current job.`);
  stopping = true;
}

process.on("SIGTERM", () => stop("SIGTERM"));
process.on("SIGINT", () => stop("SIGINT"));
