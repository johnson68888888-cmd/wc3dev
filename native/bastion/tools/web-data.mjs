// Read the web game's tables and legion modules without starting a browser.
import { createServer } from 'vite';

export function webServer(plugins = []) {
  return createServer({
    root: 'games/bastion3d',
    configFile: 'games/bastion3d/vite.config.ts',
    plugins,
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
  });
}

export async function webTables() {
  const server = await webServer();
  const web = (file) => server.ssrLoadModule(`/src/data/${file}.ts`);
  return { server, web };
}
