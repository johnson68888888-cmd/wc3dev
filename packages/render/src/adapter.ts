// Only constants here. The launcher starts the device while the renderer loads.
import { GPUFeatureName as Features } from 'three/src/renderers/webgpu/utils/WebGPUConstants.js';

/** Same adapter preference as the renderer. Some browsers expose WebGPU without a usable adapter. */
export async function requestAdapter(): Promise<GPUAdapter | null> {
  if (!navigator.gpu) return null;
  const options = { powerPreference: 'high-performance', featureLevel: 'compatibility' } as const;
  return navigator.gpu.requestAdapter(options).catch(() => null);
}

/** Pass the device to WebGPUBackend so it doesn't request a second adapter. Match its feature set. */
export function readyDevice(adapter: GPUAdapter): Promise<GPUDevice> {
  const features = Object.values(Features) as GPUFeatureName[];
  return adapter.requestDevice({ requiredFeatures: features.filter((name) => adapter.features.has(name)) });
}
