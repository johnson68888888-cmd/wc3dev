// Footstep numbers (view only).

/** Footsteps (footsteps.ts): one step per `stride` m walked; at most `cap` per display frame, only within `range` m of
 *  the camera's look-at point; `jump` m or more in one frame is a teleport (no steps); loudness `vol`, × `heavy` for
 *  the hero and the guard; the ground counts as stone where the splat map's cobble reaches `cobble`. */
export const FOOTSTEP = { stride: 1.7, cap: 5, range: 45, jump: 4, vol: 0.45, heavy: 1.6, cobble: 0.5 } as const;
