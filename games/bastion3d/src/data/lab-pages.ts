// The pages of the review lab, one a side or a neutral house, and how its menu groups them.
export const LAB_PAGES = {
  human: '人族阵营',
  legion: '尸潮阵营',
  calamity: '五大灾厄',
  canyon: '铁血峡谷',
  thornwood: '荆棘古林',
  tide: '沉没王庭',
  sky: '苍穹机械神庭',
  arcane: '万象奥庭',
  wild: '野外与道具',
} as const;
export type LabPage = keyof typeof LAB_PAGES;
export const LAB_KEYS = Object.keys(LAB_PAGES) as LabPage[];
export const LAB_SIDES: Readonly<Record<string, readonly LabPage[]>> = {
  人族: ['human'],
  尸潮: ['legion', 'calamity'],
  中立: ['canyon', 'thornwood', 'tide', 'sky', 'arcane'],
  其他: ['wild'],
};
