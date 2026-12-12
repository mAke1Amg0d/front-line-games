import { files, optionalFiles, contentTypes } from "./public-assets.mjs";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, relative, isAbsolute } from "node:path";

const root = process.cwd();
const port = Number(process.env.PORT || 4173);
const allowed = new Set([...files, ...optionalFiles]);

const server = createServer(async (request, response) => {
  try {
    if (!["GET", "HEAD"].includes(request.method)) {
      response.writeHead(405, { Allow: "GET, HEAD" });
      response.end("Method not allowed");
      return;
    }
    const url = new URL(request.url || "/", `http://${request.headers.host}`);
    const path = url.pathname.replace(/^\/front-line-games(?=\/)/, "");
    const pathname = decodeURIComponent(path === "/" ? "/index.html" : path);
    const assetPath = normalize(pathname).replace(/^([/\\])+/, "");
    const file = join(root, assetPath);
    const withinRoot = relative(root, file);
    const publicAsset = allowed.has(assetPath.replaceAll("\\", "/"));
    if (!publicAsset || withinRoot.startsWith("..") || isAbsolute(withinRoot)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) throw new Error("Not a file");
    const body = await readFile(file);
    response.writeHead(200, {
      "Content-Type": contentTypes[extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Local: http://localhost:${server.address().port}/`);
});
