// Only the canyon and the model lab request these actors.
import lord from '../assets/canyon/caldera.glb?url';
import colossus from '../assets/canyon/magma-colossus.glb?url';

export const giantFiles: Readonly<Record<string, string>> = { caldera: lord, 'magma-colossus': colossus };
