// Chromium launch settings shared by Playwright and the measuring scripts: software WebGL (no GPU in CI / cloud).
import { type Browser, chromium, type LaunchOptions } from '@playwright/test';

/** SwiftShader WebGL; PW_CHROMIUM optionally points at a preinstalled Chromium. */
export const softGL = {
  executablePath: process.env.PW_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
};

/** A fresh software-WebGL browser: one per measured run keeps runs independent. `args` are added to softGL's. */
export function launchSoftGL(extra: LaunchOptions = {}): Promise<Browser> {
  return chromium.launch({ ...softGL, ...extra, args: [...softGL.args, ...(extra.args ?? [])] });
}

/** Real GPU (WebGPU adapter). Linux: through Vulkan (needs mesa-vulkan-drivers and rw on /dev/dri/renderD128).
 *  Windows / macOS: full Chromium in new headless mode on its native backend (D3D12 / Metal); the headless shell and
 *  the Vulkan flags get no adapter there. Pages must be file:// ones: about:blank gets no adapter. Used by PERF=1
 *  and the GPU measuring scripts. */
export const realGPU: LaunchOptions =
  process.platform === 'linux'
    ? {
        executablePath: process.env.PW_CHROMIUM || undefined,
        args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
      }
    : {
        executablePath: process.env.PW_CHROMIUM || undefined,
        channel: process.env.PW_CHROMIUM ? undefined : 'chromium',
        args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'],
      };

/** A fresh real-GPU browser. `args` are added to realGPU's. */
export function launchRealGPU(extra: LaunchOptions = {}): Promise<Browser> {
  return chromium.launch({ ...realGPU, ...extra, args: [...(realGPU.args ?? []), ...(extra.args ?? [])] });
}
