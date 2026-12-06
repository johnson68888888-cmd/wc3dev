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
