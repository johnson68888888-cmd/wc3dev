// Smoke inhalation (smoke-choke.ts): soldiers standing inside a smoke cloud take damage each smoke tick.

/** `dps` damage per s of smoke tick (× SMOKE_SIM.tick per tick) of attack type `atk`, to a soldier on a cloud cell. */
export const SMOKE_CHOKE = { dps: 1, atk: 'normal' } as const;
