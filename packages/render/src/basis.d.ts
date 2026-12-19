// The part of three's Basis transcoder the model worker calls (three ships it without types).
declare module 'three/addons/libs/basis/basis_transcoder.js' {
  interface KTX2File {
    isValid(): boolean;
    getWidth(): number;
    getHeight(): number;
    getLevels(): number;
    startTranscoding(): boolean;
    getImageTranscodedSizeInBytes(level: number, layer: number, face: number, format: number): number;
    transcodeImage(
      out: Uint8Array,
      level: number,
      layer: number,
      face: number,
      format: number,
      flags: number,
      channel0: number,
      channel1: number,
    ): boolean;
    close(): void;
    delete(): void;
  }
  export interface Basis {
    initializeBasis(): void;
    KTX2File: new (bytes: Uint8Array) => KTX2File;
  }
  type Instantiate = (imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance) => void) => object;
  export default function BASIS(options: { instantiateWasm: Instantiate }): Promise<Basis>;
}
