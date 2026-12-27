// File IO and mesh decompression can start before the renderer and GLTFLoader have evaluated.
import transcoderUrl from 'three/addons/libs/basis/basis_transcoder.wasm?url';
import type { FromModelWorker, TextureSize, ToModelWorker } from './gltf-worker.ts';
import ModelWorker from './gltf-worker.ts?worker&inline';

/** More would take the cores from the shaders compiling meanwhile and slow the load down (measured 2 to 14). */
const WORKERS = 4;

/** Set before the first model is read by a page that cannot fetch its files, or only slowly: `find` gives a URL it can
 *  fetch instead, `lend` the bytes themselves, which are gone when `use` returns. */
export const MODEL_SOURCE: {
  find?: (url: string) => Promise<string>;
  lend?: (url: string, use: (bytes: ArrayBuffer) => void) => Promise<void>;
} = {};

/** One file on its way through a worker. */
interface Job {
  open(model: ArrayBuffer, sizes: TextureSize[]): void;
  fill(image: number, levels: Uint8Array<ArrayBuffer>[]): Promise<void>;
  fail(error: Error): void;
}

/** The workers and the files each is reading. */
export interface ModelReader {
  start(urls: readonly string[]): void;
  read(url: string, job: Job): void;
  stop(): void;
}

function post(worker: Worker, message: ToModelWorker): void {
  worker.postMessage(message);
}

async function sendFile(worker: Worker, url: string, id: number): Promise<void> {
  const { find, lend } = MODEL_SOURCE;
  if (lend) return lend(url, (file) => post(worker, { id, file }));
  const from = find ? await find(url) : url;
  // A data URL can be several MB and does not need resolving.
  post(worker, { id, file: from.startsWith('data:') ? from : new URL(from, location.href).href });
}

async function transcoder(): Promise<WebAssembly.Module> {
  const r = await fetch(transcoderUrl);
  if (!r.ok) throw new Error(`Texture decoder: ${r.status}`);
  return WebAssembly.compile(await r.arrayBuffer());
}

/** Workers can finish before the scene starts. Defer handing over meshes until claimed. Keep the compressed
 * textures in the workers until the first consumer arrives and all file reads have settled. */
class Reader implements ModelReader {
  private readonly workers: Worker[] = [];
  private readonly jobs: Promise<Job>[] = [];
  private readonly early = new Map<string, PromiseWithResolvers<Job>>();
  private readonly reading = new Set<number>();
  private started = false;
  private failure?: Error;
  private readonly unpack: boolean;

  constructor(unpack: boolean) {
    this.unpack = unpack;
    for (let i = 0; i < WORKERS; i++) {
      const w = new ModelWorker();
      w.onmessage = (e: MessageEvent<FromModelWorker>) => this.receive(e.data);
      w.onerror = (e) => this.fail(new Error(e.message));
      this.workers.push(w);
    }
    if (unpack)
      void transcoder().then(
        (wasm) => this.all({ wasm }),
        (e: Error) => this.fail(e),
      );
  }

  private all(message: ToModelWorker): void {
    for (const w of this.workers) post(w, message);
  }

  private fail(error: Error): void {
    this.failure = error;
    for (const task of this.jobs) void task.then((job) => job.fail(error));
    this.stop();
  }

  private receive(data: FromModelWorker): void {
    if (!('levels' in data) && this.reading.delete(data.id) && !this.reading.size && this.unpack && this.started)
      this.all({ textures: true });
    void this.jobs[data.id]?.then((job) => {
      if ('model' in data) job.open(data.model, data.sizes);
      else if ('levels' in data) void job.fill(data.image, data.levels).catch(job.fail);
      else job.fail(new Error(data.error));
    });
  }

  private request(url: string, job: Promise<Job>): void {
    const id = this.jobs.push(job) - 1;
    this.reading.add(id);
    void sendFile(this.workers[id % WORKERS] as Worker, url, id).catch((e: unknown) =>
      this.receive({ id, error: String(e) }),
    );
  }

  start(urls: readonly string[]): void {
    if (this.failure) return;
    for (const url of urls) {
      if (this.early.has(url)) continue;
      const slot = Promise.withResolvers<Job>();
      this.early.set(url, slot);
      this.request(url, slot.promise);
    }
  }

  read(url: string, job: Job): void {
    if (this.failure) {
      job.fail(this.failure);
      return;
    }
    const slot = this.early.get(url);
    if (slot) {
      this.early.delete(url);
      slot.resolve(job);
    } else this.request(url, Promise.resolve(job));
    if (!this.started && !this.reading.size && this.unpack) this.all({ textures: true });
    this.started = true;
  }

  stop(): void {
    this.early.clear();
    for (const worker of this.workers) worker.terminate();
    this.workers.length = this.jobs.length = 0;
    this.reading.clear();
  }
}

export const modelReader = (unpack: boolean): ModelReader => new Reader(unpack);
