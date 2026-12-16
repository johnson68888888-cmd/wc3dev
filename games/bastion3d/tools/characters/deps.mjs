// Resolve the offline art tools from the installed glTF Transform CLI.
import { createRequire } from 'node:module';
import path from 'node:path';

const dir = process.env.GLTF_TOOLS;
if (!dir) throw Error('Set GLTF_TOOLS to the installed @gltf-transform/cli directory');
export const req = createRequire(path.resolve(dir, 'package.json'));
export const sharp = req('sharp');
