import { createClient } from "redis";
import { config } from "./config.js";

export const redisKeys = Object.freeze({
  queue: "pixelburst:queue",
  jobIndex: "pixelburst:job-index",
  workerHeartbeat: "pixelburst:worker-heartbeat",
  job: (id) => `pixelburst:job:${id}`
});

export function createRedis(label) {
  const client = createClient({
    url: config.redisUrl,
    socket: {
      reconnectStrategy(retries) {
        return Math.min(retries * 100, 3000);
      }
    }
  });

  client.on("error", (error) => {
    console.error(`[redis:${label}]`, error.message);
  });

  return client;
}
