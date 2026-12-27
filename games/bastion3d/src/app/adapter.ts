// The launcher and the renderer share the adapter request started by the page header.
import { readyDevice } from '@wc3dev/render/adapter';

type Display = HTMLScriptElement & { adapter: Promise<GPUAdapter | null> };
export const adapterReady = (document.getElementById('display') as Display).adapter;
export const deviceReady = adapterReady.then((adapter) => adapter && readyDevice(adapter));
// The renderer will report a rejected request when awaited.
void deviceReady.catch(() => {});
