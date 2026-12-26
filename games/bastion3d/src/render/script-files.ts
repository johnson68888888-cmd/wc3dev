// The lab is opened straight from disk, where a page may not fetch the files beside it but may run them. Its build
// (vite.config.ts) wraps each model and audio bank in a script that hands the bytes over as a data URL.
const asked = new Map<string, (data: string) => void>();
/** Two may ask for one file at the same time. */
const running = new Map<string, Promise<string>>();
declare global {
  interface Window {
    labFile?: (name: string, data: string) => void;
  }
}

/** The bytes of an offline lab asset, as a URL that `fetch` takes. */
export function scriptFile(url: string): Promise<string> {
  const name = url.slice(url.lastIndexOf('/') + 1);
  window.labFile ??= (key, data) => asked.get(key)?.(data);
  const file =
    running.get(name) ??
    new Promise<string>((done, fail) => {
      const s = document.createElement('script');
      asked.set(name, (data) => {
        asked.delete(name);
        running.delete(name);
        s.remove();
        done(data);
      });
      s.onerror = () => fail(Error(`No file ${name}`));
      s.src = `./models/${name}.js`;
      document.head.append(s);
    });
  running.set(name, file);
  return file;
}
