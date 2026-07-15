import { randomUUID } from "node:crypto";
import { redisKeys } from "./redis.js";

export async function createJob(redis, job) {
  const id = randomUUID();
  const now = new Date().toISOString();

  const record = {
    id,
    status: "queued",
    createdAt: now,
    updatedAt: now,
    sourceName: job.sourceName,
    inputKey: job.inputKey,
    inputBytes: String(job.inputBytes),
    inputType: job.inputType,
    width: String(job.width),
    quality: String(job.quality),
    format: job.format,
    source: job.source || "upload",
    error: "",
    outputKey: "",
    outputBytes: "",
    durationMs: "",
    workerPod: ""
  };

  await redis.multi()
    .hSet(redisKeys.job(id), record)
    .zAdd(redisKeys.jobIndex, [{ score: Date.now(), value: id }])
    .lPush(redisKeys.queue, id)
    .exec();

  return record;
}

export async function getJob(redis, id) {
  const result = await redis.hGetAll(redisKeys.job(id));
  return result?.id ? result : null;
}

export async function listJobs(redis, limit = 40) {
  const ids = await redis.zRange(redisKeys.jobIndex, 0, limit - 1, { REV: true });
  if (!ids.length) return [];

  const jobs = await Promise.all(ids.map((id) => redis.hGetAll(redisKeys.job(id))));
  return jobs.filter((job) => job?.id);
}

export async function updateJob(redis, id, values) {
  await redis.hSet(redisKeys.job(id), {
    ...values,
    updatedAt: new Date().toISOString()
  });
}
