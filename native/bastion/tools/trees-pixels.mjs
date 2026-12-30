// Read and write the CPU baker's straight-alpha pixels with the same decoder as art.mjs.
import { execFileSync } from 'node:child_process';

const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba'];
function convert(args, input) {
  return execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], {
    input,
    windowsHide: true,
    maxBuffer: 80 * 1024 * 1024,
  });
}

export function load(file, width) {
  return convert(['-i', file, '-vf', `scale=${width}:${width}:flags=lanczos`, ...raw, 'pipe:1']);
}

export function decode(bytes, side) {
  return convert(['-i', 'pipe:0', '-vf', `scale=${side}:${side}:flags=lanczos`, ...raw, 'pipe:1'], bytes);
}

export function save(file, data, width, height = width) {
  convert([...raw, '-s', `${width}x${height}`, '-i', 'pipe:0', '-frames:v', '1', file], data);
}
