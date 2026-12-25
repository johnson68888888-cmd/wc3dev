// Imported before the engine: says how a page on disk reads its models, and has the legion's read along with the
// game's own when the address asks for them.
import { MODEL_SOURCE } from '@wc3dev/render';
import { legionFile, legionIds } from '../legion/files.ts';
import { scriptFile } from '../render/script-files.ts';
import { askedName, pageOf } from './lab-address.ts';

MODEL_SOURCE.find = scriptFile;
if (pageOf(askedName()) === 'legion') for (const id of legionIds) void legionFile(id);
