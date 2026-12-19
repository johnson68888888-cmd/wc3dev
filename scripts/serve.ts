// Serves built pages to the browser tests and measuring scripts: a page fetches its models, which file:// forbids.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

/** Origin of a server on a free local port for the files under `root`; it ends with the process. */
function serve(root: string): Promise<string> {
  const server = createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
    const meta = file.startsWith(root + path.sep) ? statSync(file, { throwIfNoEntry: false }) : undefined;
    // 204: the browser asks for a favicon by itself, and a 404 there would count as a page error
    if (!meta?.isFile()) return void res.writeHead(req.url === '/favicon.ico' ? 204 : 404).end();
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'content-length': meta.size });
    createReadStream(file, { highWaterMark: 256 * 1024 }).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.unref();
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    });
  });
}

const origins = new Map<string, Promise<string>>();

/** http URL of a local page; the files in its folder are served with it (one server per folder and process). */
export async function pageUrl(file: string): Promise<string> {
  const { dir, base } = path.parse(path.resolve(file));
  let origin = origins.get(dir);
  if (!origin) {
    origin = serve(dir);
    origins.set(dir, origin);
  }
  return `${await origin}/${encodeURIComponent(base)}`;
}
