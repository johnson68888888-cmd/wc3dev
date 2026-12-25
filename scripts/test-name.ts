// The name of a test file's bundle, for the bundler (test-bundle.ts) and the loader hook (test-bundle-hook.ts).
export const bundleName = (file: string): string => `${file.replaceAll('/', '~').slice(0, -3)}.mjs`;
