// ORE RUSH — tiny dev server for play-testing.
// Serves game/ at http://localhost:8080 (or --port <n>).
// Static files only, no build step, nothing leaves the machine.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const gameDir = path.join(here, "game");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function portFromArgs(): number {
  const i = process.argv.indexOf("--port");
  if (i !== -1 && process.argv[i + 1]) {
    const n = parseInt(process.argv[i + 1], 10);
    if (Number.isFinite(n)) return n;
  }
  const env = parseInt(process.env.PORT || "", 10);
  return Number.isFinite(env) ? env : 8080;
}

const port = portFromArgs();

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    let rel = decodeURIComponent(url.pathname);
    if (rel === "/") rel = "/index.html";
    // Never serve anything outside game/.
    const target = path.normalize(path.join(gameDir, rel));
    if (!target.startsWith(gameDir)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    const info = await stat(target);
    if (!info.isFile()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    const body = await readFile(target);
    res.writeHead(200, {
      "content-type": TYPES[path.extname(target)] || "application/octet-stream",
      "content-length": body.length,
      "cache-control": "no-store",
    });
    res.end(body);
  } catch (err) {
    res.writeHead(404);
    res.end("not found");
  }
});

server.listen(port, () => {
  console.log(`ORE RUSH dev server: http://localhost:${port}/`);
});
