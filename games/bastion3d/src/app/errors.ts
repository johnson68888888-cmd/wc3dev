// First import of the entry: uncaught errors and a stalled load are reported on the page from here on.
import { errorOverlay } from '@wc3dev/devtools';
import { LOAD_TIMEOUT_MS } from '../data/view.ts';

declare const __BUILD_ID__: string;

// The report reads the sim, so it loads after this module: errors while the sim modules evaluate are still caught.
let context = (): string => `build ${__BUILD_ID__}: sim not loaded`;
void import('../save/crash-report.ts').then((m) => {
  context = () => m.crashContext(__BUILD_ID__);
});

errorOverlay(LOAD_TIMEOUT_MS, () => context());
