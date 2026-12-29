// Start an off-desktop Godot run, or check the launcher and frame comparison without using a GPU.
import { quiet } from './gpu_session.mjs';

if (process.argv[2] === '--check') await import('./frame_checks.mjs');
else process.exitCode = await quiet(process.argv[2], process.argv.slice(3));
