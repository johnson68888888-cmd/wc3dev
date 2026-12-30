// The buildings and fighters of the factions: names, sizes in metres, the turn that faces them forward, and their
// budgets of triangles. `twin`: a wall with its face on both sides, so thick. Everything the tools of this folder need
// to know about one of them stands in its row.
export const BODIES = {
  'sky-sentry': { name: '近战步兵', high: 2.5, turn: 0, budget: 34000 },
  'sky-marksman': { name: '远程枪手', high: 2.15, turn: 0, budget: 34000 },
  'arcane-apprentice': { name: '学徒法师', high: 1.92, turn: 0, budget: 34000 },
  'arcane-sentinel': { name: '石砌守卫', high: 2.9, turn: 0, budget: 34000 },
  'calamity-bonebearer': { name: '驼背骨仆', high: 2.5, turn: 0, budget: 38000 },
  'calamity-fallen': { name: '断翼狂徒', high: 2.3, turn: 0, budget: 34000 },
  'calamity-broodling': { name: '六足幼虫', high: 1.05, turn: 0, budget: 34000 },
  'calamity-husk': { name: '半机残次品', high: 3.1, turn: 0, budget: 38000 },
};
export const HOUSES = {
  'sky-keep': { name: '神庭主城', high: 15, turn: 0, budget: 90000 },
  'sky-house': { name: '神庭住所', high: 7, turn: 0, budget: 55000 },
  'sky-wall': { name: '神庭城墙', high: 4, turn: 0, budget: 30000, twin: 1.3 },
  'sky-gate': { name: '神庭城门', high: 7, turn: 0, budget: 55000 },
  'arcane-keep': { name: '奥庭主城', high: 15, turn: 0, budget: 90000 },
  'arcane-house': { name: '奥庭住所', high: 7, turn: 0, budget: 55000 },
  'arcane-wall': { name: '奥庭城墙', high: 4, turn: 0, budget: 30000, twin: 1.4 },
  'arcane-gate': { name: '奥庭城门', high: 7, turn: 0, budget: 55000 },
  'calamity-sorrow-well': { name: '哀泣之井', high: 6, turn: 0.82, budget: 55000 },
  'calamity-spire': { name: '灾厄尖塔', high: 9, turn: 0, budget: 55000 },
};
/** Held apart from their bodies. `grip`: the middle of the fist, which is the origin of the finished piece. */
export const ARMS = {
  'sky-gun': { name: '蓝晶长枪', high: 0.405, turn: -Math.PI / 2, budget: 12000, grip: [0, 0.121, -0.287] },
  'sky-mace': { name: '蓝晶钉锤', high: 1.35, turn: 0, budget: 9000, grip: [0, 0.305, 0] },
};
/** The apprentice carries the staff the academy already has, taken higher up, so that its foot nears the ground. */
export const STAFF = { url: 'arcane/W07', grip: [0, 0.16, 0] };
export const ALL = { ...BODIES, ...HOUSES, ...ARMS };
