// The game's shared model loader. Importing it waits for the renderer, which picks the texture block format.
import { modelLoader } from '@wc3dev/render';
import { renderer } from './render.ts';

export const modelFiles = modelLoader(renderer);
