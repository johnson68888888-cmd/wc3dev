// Floating combat text tuning (view only): label pool, motion, per-zombie-type colour and size.
/** Floating combat text: at most `max` labels at once (the oldest is reused), each rising `rise` m/s for `life` s
 *  (`critLife` for a crit), starting `y` m above the hit; only hits in sight and within `seenR` m of the view show.
 *  Hits of one kind on one target within `merge` s of its label's start add to that label. Labels within `near` m
 *  of each other take spread slots: `fan` per row `fanPx` px apart, rows `rowPx` px higher. `color` per ZTYPE; the
 *  size runs `scale.min`..`max` as damage goes 0..`fullFrac` × the type's hp, in `step`s. */
export const FLOAT_TEXT = {
  max: 48,
  rise: 1.4,
  life: 0.8,
  critLife: 1.2,
  /** a forge upgrade's label over the hero */
  upLife: 2,
  upY: 2.4,
  y: 0.4,
  seenR: 2,
  merge: 0.6,
  near: 1.5,
  fan: 5,
  fanPx: 22,
  rowPx: 16,
  /** style writes are skipped while the position stays in the same `posStepPx` cell and the opacity in the same
   *  1/`opacitySteps` step */
  posStepPx: 1,
  opacitySteps: 10,
  color: ['var(--bone)', 'var(--ember)', 'var(--gold)', 'var(--q3)'],
  scale: { min: 0.8, max: 1.8, fullFrac: 0.5, step: 0.05 },
} as const;
