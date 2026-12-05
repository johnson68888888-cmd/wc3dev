// First import of the entry: uncaught errors and a stalled load are reported on the page from here on.
import { errorOverlay } from '@wc3dev/devtools';
import { LOAD_TIMEOUT_MS } from './data/view.ts';

errorOverlay(document.getElementById('err') as HTMLElement, LOAD_TIMEOUT_MS);
