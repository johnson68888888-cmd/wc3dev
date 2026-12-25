// Shaders that differ only in the numbers three gave their variables become one text, so they compile once.
import type { WebGPURenderer } from 'three/webgpu';

/** Also inside prefixed names such as NORMAL_nodeVar3. */
const NAMES = /(?<![A-Za-z0-9])(nodeUniform|nodeVarying|nodeVar|nodeConst|nodeAttribute|NodeBuffer_|fn)(\d+)/g;
/** Numbers the generated names in order of appearance, each kind from 0. The numbers three gives count both stages,
 *  so one more value in the vertex shader renames everything in an unchanged fragment shader. The bindings go by
 *  number. */
export function plainNames(code: string): string {
  const given = new Map<string, string>();
  const next = new Map<string, number>();
  return code.replace(NAMES, (name, kind: string) => {
    let to = given.get(name);
    if (to === undefined) {
      const n = next.get(kind) ?? 0;
      next.set(kind, n + 1);
      to = kind + n;
      given.set(name, to);
    }
    return to;
  });
}

interface Builder {
  vertexShader: string | null;
  fragmentShader: string | null;
  buildCode(): void;
}
/** Every shader this renderer generates from now on has plain names. WebGPU only: WebGL finds uniforms by name. */
export function sharePrograms(renderer: WebGPURenderer): void {
  const backend = renderer.backend as unknown as { createNodeBuilder(...args: unknown[]): Builder };
  const create = backend.createNodeBuilder.bind(backend);
  backend.createNodeBuilder = (...args) => {
    const builder = create(...args);
    const build = builder.buildCode.bind(builder);
    builder.buildCode = () => {
      build();
      if (builder.vertexShader) builder.vertexShader = plainNames(builder.vertexShader);
      if (builder.fragmentShader) builder.fragmentShader = plainNames(builder.fragmentShader);
    };
    return builder;
  };
}
