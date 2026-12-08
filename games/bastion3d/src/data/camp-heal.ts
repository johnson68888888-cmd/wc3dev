// Camp healing numbers: soldiers resting by a lit building regain hp.

/** Within `r` m of a lit building and with no zombie within `calm` m, a non-hero soldier regains `hps` hp per s. */
export const HEAL = { r: 6, calm: 25, hps: 1 } as const;
