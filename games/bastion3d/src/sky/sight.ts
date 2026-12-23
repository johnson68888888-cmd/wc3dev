// What of the war the player can see, asked by everything that draws or sounds it.

/** Whether anything `r` metres wide at (x, z) can be seen. */
export type Sees = (x: number, z: number, r: number) => boolean;
/** Metres round its middle within which the widest blow is still seen. */
export const SHOW_REACH = 24;
