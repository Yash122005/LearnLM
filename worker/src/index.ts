import { createServer } from "node:http";
import { serve } from "inngest/node";
import { getWorkerEnv } from "./config/env.js";
import { inngest } from "./inngest/client.js";
import { processSource } from "./inngest/functions/process-source.js";

const env = getWorkerEnv();

// Inngest handler registered via Node's native HTTP adapter (no Express required).
const inngestHandler = serve({
  client: inngest,
  functions: [processSource],
});

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

  // Lightweight health endpoint for local verification and uptime checks.
  if (url.pathname === "/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", service: "learnlm-worker" }));
    return;
  }

  // Inngest Dev Server and Inngest Cloud communicate with `/api/inngest`.
  if (url.pathname === "/api/inngest") {
    void inngestHandler(req, res);
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(env.PORT, () => {
  console.log(
    `[learnlm-worker] Listening on http://localhost:${env.PORT} (Inngest endpoint: /api/inngest)`
  );
});

function shutdown(signal: string) {
  console.log(`[learnlm-worker] Received ${signal}, shutting down...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
