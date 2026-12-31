// Local server. On Vercel, api/index.ts is the entry point instead.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { handle } from "./app.js";

const port = Number(process.env.PORT ?? 3000);
const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/favicon.ico", ["favicon.ico", "image/x-icon"]],
]);

createServer(async (req, res) => {
  try {
    const file = files.get((req.url ?? "").split("?")[0]);
    if (file) {
      const [name, type] = file;
      const body = await readFile(
        new URL(`../public/${name}`, import.meta.url),
      );
      res.writeHead(200, { "content-type": type });
      res.end(body);
      return;
    }

    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(name, [value].flat().join(", "));
    }
    if (!headers.has("x-forwarded-for") && req.socket.remoteAddress) {
      headers.set("x-forwarded-for", req.socket.remoteAddress);
    }

    // No route reads a request body, so it is not forwarded.
    const response = await handle(
      new Request(`http://${req.headers.host}${req.url}`, {
        method: req.method,
        headers,
      }),
    );

    res.statusCode = response.status;
    res.setHeaders(response.headers);
    res.end(await response.text());
  } catch (e) {
    console.error(`Request failed: ${e}`);
    res.statusCode = 400;
    res.end();
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
