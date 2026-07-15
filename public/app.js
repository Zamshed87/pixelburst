const elements = {
  health: document.querySelector("#system-health"),
  queue: document.querySelector("#queue-depth"),
  workers: document.querySelector("#active-workers"),
  total: document.querySelector("#total-jobs"),
  release: document.querySelector("#release"),
  pod: document.querySelector("#api-pod"),
  node: document.querySelector("#node-name"),
  namespace: document.querySelector("#namespace"),
  lastCheck: document.querySelector("#last-check"),
  jobs: document.querySelector("#jobs"),
  message: document.querySelector("#message"),
  file: document.querySelector("#image"),
  fileLabel: document.querySelector("#file-label"),
  form: document.querySelector("#upload-form"),
  demo: document.querySelector("#demo-burst"),
  refresh: document.querySelector("#refresh")
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function bytes(value) {
  const size = Number(value || 0);
  if (!size) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function duration(value) {
  const milliseconds = Number(value || 0);
  if (!milliseconds) return "—";
  return milliseconds < 1000 ? `${milliseconds} ms` : `${(milliseconds / 1000).toFixed(1)} s`;
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed: ${response.status}`);
  return payload;
}

async function refreshStatus() {
  const status = await requestJson("/api/status");
  elements.health.textContent = "System healthy";
  elements.queue.textContent = status.queueDepth;
  elements.workers.textContent = status.activeWorkers;
  elements.total.textContent = status.totalJobs;
  elements.release.textContent = `${status.version} · ${String(status.gitSha).slice(0, 12)}`;
  elements.pod.textContent = status.apiPod;
  elements.node.textContent = status.node;
  elements.namespace.textContent = status.namespace;
  elements.lastCheck.textContent = `Last checked ${new Date(status.checkedAt).toLocaleTimeString()}`;
}

function renderJobs(jobs) {
  if (!jobs.length) {
    elements.jobs.innerHTML = '<tr><td colspan="6" class="empty">Queue an upload or generate a demo burst.</td></tr>';
    return;
  }

  elements.jobs.innerHTML = jobs.map((job) => {
    const result = job.resultUrl
      ? `<a class="download" href="${escapeHtml(job.resultUrl)}">Download</a>`
      : "—";

    const output = job.outputBytes
      ? `${bytes(job.inputBytes)} → ${bytes(job.outputBytes)}`
      : `${bytes(job.inputBytes)} → —`;

    return `
      <tr>
        <td><strong>${escapeHtml(job.sourceName)}</strong><br><small>${escapeHtml(job.format).toUpperCase()} · ${job.width}px</small></td>
        <td><span class="status ${escapeHtml(job.status)}">${escapeHtml(job.status)}</span></td>
        <td>${output}</td>
        <td><code>${escapeHtml(job.workerPod || "waiting")}</code></td>
        <td>${duration(job.durationMs)}</td>
        <td>${result}</td>
      </tr>
    `;
  }).join("");
}

async function refreshJobs() {
  renderJobs(await requestJson("/api/jobs?limit=40"));
}

async function refreshAll() {
  try {
    await Promise.all([refreshStatus(), refreshJobs()]);
  } catch (error) {
    elements.health.textContent = "Service unavailable";
    console.error(error);
  }
}

elements.file.addEventListener("change", () => {
  elements.fileLabel.textContent = elements.file.files[0]?.name || "Choose an image";
});

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  elements.message.textContent = "Uploading and queuing image…";

  try {
    const payload = new FormData(elements.form);
    await requestJson("/api/jobs", { method: "POST", body: payload });
    elements.form.reset();
    elements.fileLabel.textContent = "Choose an image";
    elements.message.textContent = "Job queued. The worker tier will process it asynchronously.";
    await refreshAll();
  } catch (error) {
    elements.message.textContent = error.message;
  }
});

elements.demo.addEventListener("click", async () => {
  elements.demo.disabled = true;
  elements.message.textContent = "Generating a burst of twenty jobs…";

  try {
    const result = await requestJson("/api/demo-burst", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count: 20 })
    });
    elements.message.textContent = result.message;
    await refreshAll();
  } catch (error) {
    elements.message.textContent = error.message;
  } finally {
    elements.demo.disabled = false;
  }
});

elements.refresh.addEventListener("click", refreshAll);

refreshAll();
setInterval(refreshAll, 4000);
