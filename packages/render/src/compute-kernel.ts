// Build one TSL kernel and reuse its layout for many buffer sets. Three's compute() binds one
// attribute per node. Here each family shares a dispatch, an indirect table and a slice of a uniform.
import { buffer, storage } from 'three/tsl';
import * as THREE from 'three/webgpu';

interface KernelBuilder {
  compute: THREE.ComputeNode;
  build(): void;
  readonly computeShader: string;
  getBindings(): { bindings: { nodeUniform: { value: object } }[] }[];
}
interface ComputeBackend {
  createNodeBuilder(o: null, renderer: THREE.WebGPURenderer): KernelBuilder;
}

export interface ComputeKernel<K extends string> {
  pipeline: GPUComputePipeline;
  bind(buffers: Record<K, GPUBufferBinding>): GPUBindGroup;
}

/** Only the layout is compiled. The actual storage already belongs to the indirect geometry. */
export function computeArray<T extends 'uint' | 'float' | 'vec4'>(type: T): THREE.StorageBufferNode<T> {
  const size = type === 'vec4' ? 4 : 1;
  return storage(
    new THREE.StorageBufferAttribute(type === 'uint' ? new Uint32Array(1) : new Float32Array(size), size),
    type,
  );
}
// @types/three r188 omits element() on uniform buffers and workgroup arrays.
interface Vec4Buffer {
  value: Float32Array;
  element(i: number): THREE.Node<'vec4'>;
}
export function computeView(count: number): Vec4Buffer {
  return buffer(new Float32Array(4 * count), 'vec4', count) as unknown as Vec4Buffer;
}

export async function buildKernel<K extends string>(
  renderer: THREE.WebGPURenderer,
  device: GPUDevice,
  label: string,
  compute: THREE.ComputeNode,
  inputs: Record<K, { value: object }>,
): Promise<ComputeKernel<K>> {
  const builder = (renderer.backend as unknown as ComputeBackend).createNodeBuilder(null, renderer);
  builder.compute = compute;
  builder.build();
  const groups = builder.getBindings();
  const keys = Object.keys(inputs) as K[];
  if (groups.length !== 1 || groups[0].bindings.length !== keys.length) throw Error(`Unexpected layout for ${label}`);
  // TSL assigns bindings in dependency order. Match by identity so refactoring a shader cannot swap buffers.
  const slots = groups[0].bindings.map(({ nodeUniform }) => {
    const key = keys.find((k) => inputs[k].value === nodeUniform.value);
    if (!key) throw Error(`Unknown buffer in ${label}`);
    return key;
  });
  const module = device.createShaderModule({ code: builder.computeShader, label });
  const pipeline = await device.createComputePipelineAsync({
    label,
    layout: 'auto',
    compute: { module, entryPoint: 'main' },
  });
  const layout = pipeline.getBindGroupLayout(0);
  return {
    pipeline,
    bind: (buffers) =>
      device.createBindGroup({
        label,
        layout,
        entries: slots.map((key, binding) => ({ binding, resource: buffers[key] })),
      }),
  };
}
