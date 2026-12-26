// Allied outpost distances, build targets and response timing.
export const ALLY_PLAN = {
  first: 24,
  last: 48,
  stride: 2,
  interval: 2,
  sites: 24,
  rings: [8, 11, 14, 6, 16],
  directions: 24,
  houses: 2,
  towers: 3,
  troops: 12,
  guard: 3,
  post: 8,
  threat: 34,
  /** radius round the ally's own command centre that its guards answer */
  home: 18,
  priorities: { maintain: 3.5, build: 3, train: 4, defend: 5 },
} as const;
