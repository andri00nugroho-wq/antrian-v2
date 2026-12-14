import cluster from "node:cluster";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import zlib from "node:zlib";

function detectEffectiveCpus() {
  try {
    const cpuMax = fs.readFileSync("/sys/fs/cgroup/cpu.max", "utf8").trim().split(/\s+/);
    if (cpuMax.length === 2 && cpuMax[0] !== "max") {
      const quota = Number.parseInt(cpuMax[0], 10);
      const period = Number.parseInt(cpuMax[1], 10);
      if (Number.isFinite(quota) && Number.isFinite(period) && quota > 0 && period > 0) {
        return quota / period;
      }
    }
  } catch {
    // Ignore when not running under cgroup v2
  }
  try {
    const quota = Number.parseInt(fs.readFileSync("/sys/fs/cgroup/cpu/cpu.cfs_quota_us", "utf8").trim(), 10);
    const period = Number.parseInt(fs.readFileSync("/sys/fs/cgroup/cpu/cpu.cfs_period_us", "utf8").trim(), 10);
    if (Number.isFinite(quota) && Number.isFinite(period) && quota > 0 && period > 0) {
      return quota / period;
    }
  } catch {
    // Ignore when not running under cgroup v1
  }
  return os.availableParallelism();
}

if (cluster.isPrimary) {
  const configured = Number.parseInt(process.env.WEB_CONCURRENCY ?? "", 10);
  const effectiveCpus = detectEffectiveCpus();
  const autoWorkers = Math.min(2, Math.max(1, Math.floor(effectiveCpus)));
  const workerCount = Number.isFinite(configured) && configured > 0 ? configured : autoWorkers;
  const workerEnv = {
    ...process.env,
    ANTRIAN_FASTPATH_BYPASS_TOKEN: crypto.randomBytes(16).toString("hex"),
  };
  const forkWorker = () => cluster.fork(workerEnv);

  for (let i = 0; i < workerCount; i += 1) {
    forkWorker();
  }

  const shutdown = () => {
    for (const worker of Object.values(cluster.workers ?? {})) {
      worker?.disconnect();
    }
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  cluster.on("exit", (worker) => {
    if (!worker.exitedAfterDisconnect) {
      forkWorker();
    }
  });
} else {
  if (process.env.FASTPATH_DISABLED !== "1") {
    installHotRouteFastPath();
  }
  await import("./server.js");
}

/*
 * Hot-route fast path
 * -------------------
 * "/" (static login shell) and "/api/health" are the most requested routes. Going
 * through the full Next.js pipeline for them means middleware + router + header
 * matching + per-request gzip (and an upstream proxy hop for /api/health) on every
 * hit. Here we let Next.js render each route once (internal request), keep the exact
 * status/headers/body in memory, pre-gzip it once, and answer repeat requests
 * straight from memory. Anything unusual (RSC/prefetch requests, query strings,
 * tracking host, cookies, errors) is delegated to Next.js unchanged.
 */
function installHotRouteFastPath() {
  const BYPASS_HEADER = "x-antrian-fastpath";
  const BYPASS_TOKEN = process.env.ANTRIAN_FASTPATH_BYPASS_TOKEN;
  if (!BYPASS_TOKEN) {
    throw new Error("Missing shared fast-path bypass token");
  }
  const ROUTES = new Map([
    // Static login shell: identical for every visitor of a given build.
    ["/", { ttlMs: 60_000, staleMs: 300_000, cacheNon200: false }],
    // Health stays honest: refreshed every second, no stale-while-revalidate so 503 surfaces right away.
    ["/api/health", { ttlMs: 1_000, staleMs: 0, cacheNon200: true }],
  ]);
  const NEXT_SPECIAL_HEADERS = ["rsc", "next-router-prefetch", "next-router-state-tree", "next-action", "next-url"];
  const DROP_HEADERS = new Set([
    "content-length",
    "content-encoding",
    "transfer-encoding",
    "connection",
    "keep-alive",
    "date",
    "vary",
  ]);
  const trackingHosts = (() => {
    const hosts = new Set();
    for (const part of (process.env.TRACKING_HOSTS ?? "").split(",")) {
      const clean = part.trim().toLowerCase().split(":")[0];
      if (clean) hosts.add(clean);
    }
    const trackingUrl = process.env.NEXT_PUBLIC_TRACKING_BASE_URL ?? "";
    if (trackingUrl) {
      try {
        const parsed = new URL(trackingUrl);
        if (parsed.hostname) hosts.add(parsed.hostname.toLowerCase());
      } catch {
        // ignore invalid URL
      }
    }
    return hosts;
  })();
  const cache = new Map(); // path -> entry
  const inflight = new Map(); // path -> Promise<entry|null>

  function requestHost(req) {
    const raw = req.headers["x-forwarded-host"] || req.headers.host || "";
    return String(raw).split(",")[0].trim().split(":")[0].toLowerCase();
  }

  function isTrackingHost(req) {
    const host = requestHost(req);
    if (!host) return false;
    return trackingHosts.has(host) || host.startsWith("track.");
  }

  function eligibleRoute(req) {
    if (req.method !== "GET" && req.method !== "HEAD") return null;
    if (req.headers[BYPASS_HEADER] === BYPASS_TOKEN) return null;
    if (req.headers.cookie !== undefined || req.headers.authorization !== undefined) return null;
    const route = ROUTES.get(req.url);
    if (!route) return null;
    for (const name of NEXT_SPECIAL_HEADERS) {
      if (req.headers[name] !== undefined) return null;
    }
    if (isTrackingHost(req)) return null;
    return route;
  }

  function fetchFromNext(req, path) {
    const localAddress = String(req.socket.localAddress || "127.0.0.1").replace(/^::ffff:/, "");
    return new Promise((resolve, reject) => {
      const forwardedHost = req.headers["x-forwarded-host"];
      const internal = http.request(
        {
          host: localAddress,
          port: req.socket.localPort,
          path,
          method: "GET",
          headers: {
            host: req.headers.host || "localhost",
            accept: req.headers.accept || "*/*",
            "accept-encoding": "identity",
            ...(forwardedHost ? { "x-forwarded-host": forwardedHost } : {}),
            [BYPASS_HEADER]: BYPASS_TOKEN,
          },
          timeout: 5_000,
        },
        (res) => {
          const chunks = [];
          res.on("data", (chunk) => chunks.push(chunk));
          res.on("end", () => resolve({ status: res.statusCode || 502, headers: res.headers, body: Buffer.concat(chunks) }));
          res.on("error", reject);
        },
      );
      internal.on("timeout", () => internal.destroy(new Error("fastpath internal request timeout")));
      internal.on("error", reject);
      internal.end();
    });
  }

  function buildEntry(route, result) {
    if (result.headers["set-cookie"]) return null;
    if (result.status !== 200 && !route.cacheNon200) return null;
    const headers = {};
    for (const [name, value] of Object.entries(result.headers)) {
      if (!DROP_HEADERS.has(name) && value !== undefined) headers[name] = value;
    }
    const body = result.body;
    const gzip = body.length >= 1024 ? zlib.gzipSync(body, { level: 9 }) : null;
    const now = Date.now();
    return {
      status: result.status,
      headers,
      body,
      gzip,
      etag: typeof headers.etag === "string" ? headers.etag : null,
      freshUntil: now + route.ttlMs,
      staleUntil: now + route.staleMs,
    };
  }

  function refresh(req, path, cacheKey, route) {
    const pending = inflight.get(cacheKey);
    if (pending) return pending;
    const promise = fetchFromNext(req, path)
      .then((result) => {
        const entry = buildEntry(route, result);
        if (entry) cache.set(cacheKey, entry);
        else cache.delete(cacheKey);
        return entry;
      })
      .catch((error) => {
        console.warn(`[fastpath] Refresh failed for ${path}:`, error);
        cache.delete(cacheKey);
        return null;
      })
      .finally(() => inflight.delete(cacheKey));
    inflight.set(cacheKey, promise);
    return promise;
  }

  function send(req, res, entry) {
    const headers = { ...entry.headers };
    if (entry.etag && req.headers["if-none-match"] === entry.etag) {
      res.writeHead(304, headers);
      res.end();
      return;
    }
    let payload = entry.body;
    if (entry.gzip) {
      headers.vary = "Accept-Encoding";
      const gzipEncoding = String(req.headers["accept-encoding"] || "")
        .split(",")
        .find((encoding) => encoding.trim().split(";")[0].trim().toLowerCase() === "gzip");
      const gzipQuality = gzipEncoding?.split(";").slice(1).map((part) => part.trim()).find((part) => /^q=/i.test(part));
      if (gzipEncoding && (!gzipQuality || Number(gzipQuality.slice(2)) > 0)) {
        payload = entry.gzip;
        headers["content-encoding"] = "gzip";
      }
    }
    headers["content-length"] = String(payload.length);
    res.writeHead(entry.status, headers);
    res.end(req.method === "HEAD" ? undefined : payload);
  }

  function wrap(listener) {
    return function fastPathListener(req, res) {
      const route = eligibleRoute(req);
      if (!route) return listener.call(this, req, res);
      const path = req.url;
      const host = String(req.headers.host || "").toLowerCase();
      const forwardedHost = String(req.headers["x-forwarded-host"] || "").toLowerCase();
      const cacheKey = `${host}\u0000${forwardedHost}\u0000${path}`;
      const entry = cache.get(cacheKey);
      const now = Date.now();
      if (entry && now < entry.freshUntil) {
        send(req, res, entry);
        return;
      }
      if (entry && now < entry.staleUntil) {
        refresh(req, path, cacheKey, route);
        send(req, res, entry);
        return;
      }
      refresh(req, path, cacheKey, route).then((fresh) => {
        if (fresh) send(req, res, fresh);
        else listener.call(this, req, res);
      });
    };
  }

  const originalCreateServer = http.createServer;
  http.createServer = function patchedCreateServer(...args) {
    const index = args.findIndex((arg) => typeof arg === "function");
    if (index !== -1) args[index] = wrap(args[index]);
    const server = originalCreateServer.apply(this, args);
    if (index === -1) {
      // Listener attached later via server.on("request", fn)
      const originalOn = server.on;
      server.on = function patchedOn(event, fn) {
        return originalOn.call(this, event, event === "request" && typeof fn === "function" ? wrap(fn) : fn);
      };
    }
    return server;
  };
}
