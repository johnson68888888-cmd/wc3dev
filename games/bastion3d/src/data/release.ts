// Release samples measured in actor space before the uniform actor or perch scale.
export const RELEASE_POINTS = {
  'net-hunter': [-0.077, 0.777, 0.582],
  'ivory-priestess': [0.044, 0.711, 0.421],
  'dwarf-gunner': [-0.0272, 0.7909, 0.7557],
  'dwarf-mortar': [0.0175, 0.8977, 0.6319],
  mortar: [-0.022, 1.359, 0.943],
  priest: [-0.69, 1.906, 1.084],
  ranger: [-0.16, 1.513, 0.63],
  sniper: [-0.145, 1.545, 1.255],
  firebearer: [-0.153, 1.123, 1.067],
  hero: [-0.07, 1.426, 0.864],
  perch: [0, 1.15, 0],
} as const;
