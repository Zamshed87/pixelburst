import { config } from "./config.js";

if (config.mode === "worker") {
  await import("./worker.js");
} else {
  await import("./server.js");
}
